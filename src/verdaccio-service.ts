import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecsPatterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as efs from 'aws-cdk-lib/aws-efs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53Targets from 'aws-cdk-lib/aws-route53-targets';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import * as YAML from 'yaml';

const VERDACCIO_CONTAINER_NAME = 'verdaccio';
const VERDACCIO_EFS_VOLUME_NAME = 'verdaccio-efs';
const VERDACCIO_PORT = 4873;
const VERDACCIO_STORAGE_PATH = '/verdaccio/storage';
const VERDACCIO_UID = '10001';
const VERDACCIO_GID = '65533';

/**
 * Configuration properties for `VerdaccioService`.
 */
export interface VerdaccioServiceProps {
  /**
   * Verdaccio configuration object that will be serialized to `config.yaml`.
   *
   * @see https://verdaccio.org/docs/configuration
   */
  readonly verdaccioConfig: Record<string, any>;

  /**
   * Existing VPC in which to deploy the ECS Fargate service and EFS file system.
   *
   * @default - A new VPC is created.
   */
  readonly vpc?: ec2.IVpc;

  /**
   * Existing Route 53 hosted zone in which to create an alias A record
   * pointing to the Verdaccio Network Load Balancer.
   *
   * Must be provided together with `customHostedZoneCertificate` to enable TLS (port 443).
   *
   * @default - No Route 53 DNS record or TLS listener is created.
   */
  readonly customHostedZone?: route53.IHostedZone;

  /**
   * ACM certificate used for the TLS (port 443) listener on the Network Load Balancer.
   *
   * Must be provided together with `customHostedZone` to enable TLS (port 443).
   *
   * @default - No TLS listener is created.
   */
  readonly customHostedZoneCertificate?: acm.ICertificate;

  /**
   * Optional subdomain or record name to create inside `customHostedZone`.
   *
   * @default - Apex record of `customHostedZone`.
   */
  readonly recordName?: string;

  /**
   * The number of CPU units used by the Fargate task.
   *
   * @default 1024
   */
  readonly cpu?: number;

  /**
   * The amount (in MiB) of memory used by the Fargate task.
   *
   * @default 4096
   */
  readonly memoryLimitMiB?: number;

  /**
   * The desired number of Fargate tasks to run.
   *
   * @default 1
   */
  readonly desiredCount?: number;

  /**
   * Whether the Network Load Balancer is internet-facing.
   *
   * When set to `false`, the Fargate service security group restricts port 4873
   * ingress to the VPC CIDR block.
   *
   * @default true
   */
  readonly publicLoadBalancer?: boolean;

  /**
   * Removal policy applied to the EFS file system.
   *
   * @default cdk.RemovalPolicy.RETAIN
   */
  readonly removalPolicy?: cdk.RemovalPolicy;
}

/**
 * Deploys a private Verdaccio npm registry on AWS ECS Fargate backed by an
 * encrypted Amazon EFS file system and a Secrets Manager `htpasswd` secret.
 */
export class VerdaccioService extends Construct {
  /**
   * Secrets Manager secret storing the `htpasswd` credentials injected as `HTPASSWD`.
   */
  public readonly verdaccioHTPasswordSecret: secretsmanager.Secret;

  /**
   * The Network Load Balanced ECS Fargate service running Verdaccio.
   */
  public readonly fargateService: ecsPatterns.NetworkLoadBalancedFargateService;

  /**
   * The encrypted EFS file system persisting Verdaccio package storage.
   */
  public readonly verdaccioEfsFileSystem: efs.FileSystem;

  /**
   * The EFS access point enforcing Verdaccio's POSIX UID/GID (`10001:65533`) on `/verdaccio/storage`.
   */
  public readonly verdaccioEfsAccessPoint: efs.AccessPoint;

  constructor(scope: Construct, id: string, props: VerdaccioServiceProps) {
    super(scope, id);

    if (Boolean(props.customHostedZone) !== Boolean(props.customHostedZoneCertificate)) {
      throw new Error(
        'Both customHostedZone and customHostedZoneCertificate must be provided together to configure TLS and a custom domain.',
      );
    }

    const publicLoadBalancer = props.publicLoadBalancer ?? true;
    const configYaml = YAML.stringify(props.verdaccioConfig);
    const configBase64 = Buffer.from(configYaml, 'utf8').toString('base64');

    this.verdaccioHTPasswordSecret = new secretsmanager.Secret(
      this,
      'VerdaccioHTPasswordSecret',
    );

    this.fargateService = new ecsPatterns.NetworkLoadBalancedFargateService(
      this,
      'VerdaccioService',
      {
        vpc: props.vpc,
        cpu: props.cpu ?? 1024,
        memoryLimitMiB: props.memoryLimitMiB ?? 4096,
        desiredCount: props.desiredCount ?? 1,
        publicLoadBalancer,
        platformVersion: ecs.FargatePlatformVersion.VERSION1_4,
        taskImageOptions: {
          containerName: VERDACCIO_CONTAINER_NAME,
          image: ecs.ContainerImage.fromAsset(path.join(__dirname, 'assets'), {
            buildArgs: {
              VERDACCIO_CONFIG_BASE64: configBase64,
            },
          }),
          secrets: {
            HTPASSWD: ecs.Secret.fromSecretsManager(
              this.verdaccioHTPasswordSecret,
            ),
          },
          containerPort: VERDACCIO_PORT,
        },
      },
    );

    this.configureAllowedPorts(publicLoadBalancer);

    if (props.customHostedZone && props.customHostedZoneCertificate) {
      this.configureTlsAndDomain(
        props.customHostedZoneCertificate,
        props.customHostedZone,
        props.recordName,
      );
    }

    this.verdaccioEfsFileSystem = this.createVerdaccioEfsFileSystem(
      props.removalPolicy ?? cdk.RemovalPolicy.RETAIN,
    );
    this.verdaccioEfsAccessPoint = this.createVerdaccioEfsAccessPoint();

    this.configureContainerMountVolumes();
  }

  private configureAllowedPorts(publicLoadBalancer: boolean) {
    // Allow only Verdaccio's container port (4873) for NLB traffic & health checks.
    // An internet-facing NLB preserves client source IPs on TCP listeners; an internal
    // NLB only needs traffic from within the VPC CIDR.
    const peer = publicLoadBalancer
      ? ec2.Peer.anyIpv4()
      : ec2.Peer.ipv4(this.fargateService.cluster.vpc.vpcCidrBlock);

    this.fargateService.service.connections.allowFrom(
      peer,
      ec2.Port.tcp(VERDACCIO_PORT),
      'Allow Verdaccio traffic from load balancer',
    );
  }

  private configureTlsAndDomain(
    certificate: acm.ICertificate,
    hostedZone: route53.IHostedZone,
    recordName?: string,
  ) {
    this.fargateService.loadBalancer.addListener('HttpsListener', {
      protocol: elbv2.Protocol.TLS,
      port: 443,
      defaultTargetGroups: [this.fargateService.targetGroup],
      certificates: [
        elbv2.ListenerCertificate.fromCertificateManager(certificate),
      ],
    });

    new route53.ARecord(this, 'LoadBalancerARecord', {
      zone: hostedZone,
      recordName,
      target: route53.RecordTarget.fromAlias(
        new route53Targets.LoadBalancerTarget(this.fargateService.loadBalancer),
      ),
    });
  }

  private createVerdaccioEfsFileSystem(removalPolicy: cdk.RemovalPolicy): efs.FileSystem {
    const fileSystem = new efs.FileSystem(this, 'VerdaccioEfsFileSystem', {
      vpc: this.fargateService.cluster.vpc,
      encrypted: true,
      removalPolicy,
    });

    // Restrict NFS (TCP 2049) strictly to the Verdaccio Fargate service security group
    fileSystem.connections.allowDefaultPortFrom(
      this.fargateService.service,
      'Allow NFS traffic from Verdaccio Fargate service',
    );

    // Grant the Fargate task role IAM permissions to mount and write to EFS
    fileSystem.grantReadWrite(this.fargateService.taskDefinition.taskRole);

    return fileSystem;
  }

  private createVerdaccioEfsAccessPoint(): efs.AccessPoint {
    return this.verdaccioEfsFileSystem.addAccessPoint(
      'VerdaccioEfsAccessPoint',
      {
        path: VERDACCIO_STORAGE_PATH,
        createAcl: {
          ownerUid: VERDACCIO_UID,
          ownerGid: VERDACCIO_GID,
          permissions: '0750',
        },
        posixUser: {
          uid: VERDACCIO_UID,
          gid: VERDACCIO_GID,
        },
      },
    );
  }

  private configureContainerMountVolumes() {
    this.fargateService.taskDefinition.addVolume({
      name: VERDACCIO_EFS_VOLUME_NAME,
      efsVolumeConfiguration: {
        fileSystemId: this.verdaccioEfsFileSystem.fileSystemId,
        transitEncryption: 'ENABLED',
        authorizationConfig: {
          accessPointId: this.verdaccioEfsAccessPoint.accessPointId,
          iam: 'ENABLED',
        },
      },
    });

    const container = this.fargateService.taskDefinition.findContainer(
      VERDACCIO_CONTAINER_NAME,
    );
    container!.addMountPoints({
      sourceVolume: VERDACCIO_EFS_VOLUME_NAME,
      containerPath: VERDACCIO_STORAGE_PATH,
      readOnly: false,
    });

    // Ensure EFS mount targets finish provisioning before ECS tasks launch
    this.fargateService.service.node.addDependency(
      this.verdaccioEfsFileSystem.mountTargetsAvailable,
    );
  }
}
