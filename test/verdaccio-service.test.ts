import * as fs from 'fs';
import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as route53 from 'aws-cdk-lib/aws-route53';

import { VerdaccioService } from '../src';

const sampleVerdaccioConfig = {
  storage: '/verdaccio/storage',
  auth: {
    htpasswd: {
      file: '/verdaccio/conf/htpasswd',
    },
  },
  uplinks: {
    npmjs: {
      url: 'https://registry.npmjs.org/',
      cache: false,
    },
  },
  packages: {
    '@*': {
      access: '$authenticated',
      publish: '$authenticated',
    },
    '**': {
      access: '$all',
      publish: '$authenticated',
      proxy: 'npmjs',
    },
  },
  web: {
    enable: true,
  },
  logs: { type: 'stdout', format: 'pretty', level: 'http' },
};

describe('VerdaccioService', () => {
  test('synthesizes default CDK v2 resources without dirtying src/assets', () => {
    const stack = new cdk.Stack();

    const service = new VerdaccioService(stack, 'Verdaccio', {
      verdaccioConfig: sampleVerdaccioConfig,
    });

    const template = Template.fromStack(stack);

    template.resourceCountIs('AWS::EC2::VPC', 1);
    template.resourceCountIs('AWS::ECS::Cluster', 1);
    template.resourceCountIs('AWS::ElasticLoadBalancingV2::LoadBalancer', 1);
    template.resourceCountIs('AWS::SecretsManager::Secret', 1);
    template.resourceCountIs('AWS::EFS::FileSystem', 1);
    template.resourceCountIs('AWS::EFS::AccessPoint', 1);

    template.hasResourceProperties('AWS::ECS::Service', {
      LaunchType: 'FARGATE',
      PlatformVersion: '1.4.0',
      DesiredCount: 1,
    });

    template.hasResourceProperties('AWS::ECS::TaskDefinition', {
      Cpu: '1024',
      Memory: '4096',
      ContainerDefinitions: Match.arrayWith([
        Match.objectLike({
          Name: 'verdaccio',
          PortMappings: Match.arrayWith([
            Match.objectLike({ ContainerPort: 4873 }),
          ]),
          Secrets: Match.arrayWith([
            Match.objectLike({
              Name: 'HTPASSWD',
              ValueFrom: {
                Ref: stack.getLogicalId(
                  service.verdaccioHTPasswordSecret.node.defaultChild as cdk.CfnElement,
                ),
              },
            }),
          ]),
          MountPoints: Match.arrayWith([
            {
              SourceVolume: 'verdaccio-efs',
              ContainerPath: '/verdaccio/storage',
              ReadOnly: false,
            },
          ]),
        }),
      ]),
    });

    // Ensure no generated config.yaml file is written to src/assets during synth
    expect(
      fs.existsSync(path.join(__dirname, '..', 'src', 'assets', 'config.yaml')),
    ).toBe(false);
  });

  test('configures encrypted EFS with POSIX AccessPoint, transit encryption, and IAM auth', () => {
    const stack = new cdk.Stack();

    new VerdaccioService(stack, 'Verdaccio', {
      verdaccioConfig: sampleVerdaccioConfig,
    });

    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::EFS::FileSystem', {
      Encrypted: true,
    });

    template.hasResourceProperties('AWS::EFS::AccessPoint', {
      PosixUser: {
        Uid: '10001',
        Gid: '65533',
      },
      RootDirectory: {
        Path: '/verdaccio/storage',
        CreationInfo: {
          OwnerUid: '10001',
          OwnerGid: '65533',
          Permissions: '0750',
        },
      },
    });

    template.hasResourceProperties('AWS::ECS::TaskDefinition', {
      Volumes: Match.arrayWith([
        Match.objectLike({
          Name: 'verdaccio-efs',
          EFSVolumeConfiguration: Match.objectLike({
            TransitEncryption: 'ENABLED',
            AuthorizationConfig: Match.objectLike({
              IAM: 'ENABLED',
              AccessPointId: Match.anyValue(),
            }),
          }),
        }),
      ]),
    });

    // Task role must have EFS ClientMount and ClientWrite IAM permissions
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Allow',
            Action: Match.arrayWith([
              'elasticfilesystem:ClientMount',
              'elasticfilesystem:ClientWrite',
            ]),
          }),
        ]),
      },
    });
  });

  test('enforces least-privilege security groups (no 0-65535 and no 0.0.0.0/0 on NFS 2049)', () => {
    const stack = new cdk.Stack();

    new VerdaccioService(stack, 'Verdaccio', {
      verdaccioConfig: sampleVerdaccioConfig,
    });

    const template = Template.fromStack(stack);

    const securityGroups = template.findResources('AWS::EC2::SecurityGroup');
    const ingressRules = template.findResources('AWS::EC2::SecurityGroupIngress');

    const allIngressRules: Array<Record<string, any>> = [];
    for (const sg of Object.values(securityGroups)) {
      const inlineIngress = sg.Properties?.SecurityGroupIngress ?? [];
      allIngressRules.push(...inlineIngress);
    }
    for (const rule of Object.values(ingressRules)) {
      if (rule.Properties) {
        allIngressRules.push(rule.Properties);
      }
    }

    // Never allow all TCP ports (0-65535)
    for (const rule of allIngressRules) {
      expect(rule.FromPort === 0 && rule.ToPort === 65535).toBe(false);
    }

    // Never allow NFS port 2049 from 0.0.0.0/0
    for (const rule of allIngressRules) {
      if (rule.FromPort === 2049 || rule.ToPort === 2049) {
        expect(rule.CidrIp).not.toBe('0.0.0.0/0');
      }
    }

    // EFS NFS port 2049 must be restricted to the Fargate service security group
    template.hasResourceProperties('AWS::EC2::SecurityGroupIngress', {
      IpProtocol: 'tcp',
      FromPort: 2049,
      ToPort: 2049,
      SourceSecurityGroupId: Match.objectLike({
        'Fn::GetAtt': Match.anyValue(),
      }),
    });

    // Fargate service ingress must allow Verdaccio port 4873
    const hasVerdaccioPortRule = allIngressRules.some(
      (rule) => rule.IpProtocol === 'tcp' && rule.FromPort === 4873 && rule.ToPort === 4873,
    );
    expect(hasVerdaccioPortRule).toBe(true);
  });

  test('configures optional TLS listener and Route 53 alias record with interfaces', () => {
    const stack = new cdk.Stack();

    const hostedZone = route53.HostedZone.fromHostedZoneAttributes(stack, 'Zone', {
      hostedZoneId: 'Z1234567890ABC',
      zoneName: 'example.com',
    });
    const certificate = acm.Certificate.fromCertificateArn(
      stack,
      'Cert',
      'arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012',
    );

    new VerdaccioService(stack, 'Verdaccio', {
      verdaccioConfig: sampleVerdaccioConfig,
      customHostedZone: hostedZone,
      customHostedZoneCertificate: certificate,
      recordName: 'npm',
    });

    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::ElasticLoadBalancingV2::Listener', {
      Port: 443,
      Protocol: 'TLS',
      Certificates: [
        {
          CertificateArn:
            'arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012',
        },
      ],
    });

    template.hasResourceProperties('AWS::Route53::RecordSet', {
      HostedZoneId: 'Z1234567890ABC',
      Name: 'npm.example.com.',
      Type: 'A',
      AliasTarget: Match.objectLike({
        DNSName: Match.anyValue(),
      }),
    });
  });

  test('throws when only one of customHostedZone or customHostedZoneCertificate is provided', () => {
    const stack = new cdk.Stack();
    const hostedZone = route53.HostedZone.fromHostedZoneAttributes(stack, 'Zone', {
      hostedZoneId: 'Z1234567890ABC',
      zoneName: 'example.com',
    });

    expect(() => {
      new VerdaccioService(stack, 'Verdaccio', {
        verdaccioConfig: sampleVerdaccioConfig,
        customHostedZone: hostedZone,
      });
    }).toThrow(/customHostedZone.*customHostedZoneCertificate/);
  });

  test('supports custom VPC, custom task sizing, and internal load balancer', () => {
    const stack = new cdk.Stack();
    const vpc = new ec2.Vpc(stack, 'CustomVpc', {
      maxAzs: 2,
      ipAddresses: ec2.IpAddresses.cidr('10.42.0.0/16'),
    });

    new VerdaccioService(stack, 'Verdaccio', {
      verdaccioConfig: sampleVerdaccioConfig,
      vpc,
      cpu: 512,
      memoryLimitMiB: 2048,
      desiredCount: 2,
      publicLoadBalancer: false,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const template = Template.fromStack(stack);

    // Reuses the custom VPC instead of creating a second one
    template.resourceCountIs('AWS::EC2::VPC', 1);

    template.hasResourceProperties('AWS::ECS::TaskDefinition', {
      Cpu: '512',
      Memory: '2048',
    });

    template.hasResourceProperties('AWS::ECS::Service', {
      DesiredCount: 2,
    });

    template.hasResourceProperties('AWS::ElasticLoadBalancingV2::LoadBalancer', {
      Scheme: 'internal',
    });

    // Internal NLB restricts port 4873 ingress to the VPC CIDR instead of 0.0.0.0/0
    template.hasResourceProperties('AWS::EC2::SecurityGroup', {
      SecurityGroupIngress: Match.arrayWith([
        Match.objectLike({
          IpProtocol: 'tcp',
          FromPort: 4873,
          ToPort: 4873,
          CidrIp: {
            'Fn::GetAtt': [
              stack.getLogicalId(vpc.node.defaultChild as cdk.CfnElement),
              'CidrBlock',
            ],
          },
        }),
      ]),
    });
  });
});