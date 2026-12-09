# verdaccio-service-construct

An AWS CDK v2 construct library for deploying a private [Verdaccio](https://verdaccio.org/) npm registry on **Amazon ECS Fargate** backed by an **encrypted Amazon EFS** file system and **AWS Secrets Manager**.

## Architecture

`VerdaccioService` provisions a production-ready Verdaccio 6 registry with least-privilege networking and IAM-authenticated EFS persistence:

```text
Internet / VPC Clients
        │
        ▼ (TCP :80, optional TLS :443 via ACM + Route 53 Alias)
Network Load Balancer
        │
        ▼ (TCP :4873 only)
ECS Fargate Service (verdaccio/verdaccio:6, non-root UID 10001:65533)
   ├── Secrets Manager ──► HTPASSWD env var ──► /verdaccio/conf/htpasswd
   └── Amazon EFS (TCP :2049 from Fargate SG only, encrypted at rest & in transit)
          └── EFS Access Point (/verdaccio/storage, POSIX 10001:65533, IAM auth)
```

### Key Features

- **Verdaccio 6 (Non-Root Container):** Built on `verdaccio/verdaccio:6` running as unprivileged user `10001:65533` with clean `exec` signal handling.
- **Persistent Encrypted EFS Storage:** Provisions an encrypted Amazon EFS file system with an `AccessPoint` enforcing POSIX user `10001:65533` on `/verdaccio/storage`, TLS in-transit encryption (`transitEncryption: 'ENABLED'`), and EFS IAM authorization (`iam: 'ENABLED'`) granted to the Fargate task role.
- **Least-Privilege Security Groups:** EFS port `2049` is restricted strictly to the Fargate service security group, and Fargate ingress is limited to Verdaccio port `4873` (restricted to the VPC CIDR when `publicLoadBalancer: false`).
- **Secrets Manager Integration:** Creates a Secrets Manager secret injected as `HTPASSWD` and written to `/verdaccio/conf/htpasswd` on container startup.
- **Optional TLS & Custom Domain:** Accepts `acm.ICertificate` and `route53.IHostedZone` interfaces to add a port `443` TLS listener and Route 53 alias `A` record.
- **Zero Side-Effect Synthesis:** Serializes `verdaccioConfig` to YAML via Docker build arguments rather than mutating files on disk during `cdk synth`.

## Installation

Requires **AWS CDK v2** (`aws-cdk-lib >= 2.170.0`), `constructs >= 10.5.1`, and Node.js `>= 20`.

```bash
npm install verdaccio-service-construct aws-cdk-lib constructs
```

or with Yarn:

```bash
yarn add verdaccio-service-construct aws-cdk-lib constructs
```

## Usage

### Basic Setup

```ts
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { VerdaccioService } from 'verdaccio-service-construct';

export class RegistryStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const verdaccio = new VerdaccioService(this, 'Verdaccio', {
      verdaccioConfig: {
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
          '@my-org/*': {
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
      },
    });

    new cdk.CfnOutput(this, 'RegistryUrl', {
      value: `http://${verdaccio.fargateService.loadBalancer.loadBalancerDnsName}`,
    });

    new cdk.CfnOutput(this, 'HtpasswdSecretArn', {
      value: verdaccio.verdaccioHTPasswordSecret.secretArn,
    });
  }
}
```

### Custom Domain & TLS (Route 53 + ACM)

Pass an existing `route53.IHostedZone` and `acm.ICertificate` (plus an optional `recordName` for subdomains) to enable HTTPS on port `443`:

```ts
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { VerdaccioService } from 'verdaccio-service-construct';

const hostedZone = route53.HostedZone.fromLookup(this, 'Zone', {
  domainName: 'example.com',
});

const certificate = new acm.Certificate(this, 'Certificate', {
  domainName: 'npm.example.com',
  validation: acm.CertificateValidation.fromDns(hostedZone),
});

new VerdaccioService(this, 'Verdaccio', {
  verdaccioConfig: {
    storage: '/verdaccio/storage',
    auth: { htpasswd: { file: '/verdaccio/conf/htpasswd' } },
    uplinks: { npmjs: { url: 'https://registry.npmjs.org/' } },
    packages: {
      '@my-org/*': { access: '$authenticated', publish: '$authenticated' },
      '**': { access: '$all', publish: '$authenticated', proxy: 'npmjs' },
    },
  },
  customHostedZone: hostedZone,
  customHostedZoneCertificate: certificate,
  recordName: 'npm',
});
```

### Custom VPC & Internal Registry

Deploy into an existing VPC with an internal Network Load Balancer and custom Fargate task sizing:

```ts
import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { VerdaccioService } from 'verdaccio-service-construct';

const vpc = ec2.Vpc.fromLookup(this, 'ExistingVpc', { vpcId: 'vpc-0123456789abcdef0' });

new VerdaccioService(this, 'InternalVerdaccio', {
  vpc,
  publicLoadBalancer: false,
  cpu: 512,
  memoryLimitMiB: 2048,
  desiredCount: 2,
  removalPolicy: cdk.RemovalPolicy.RETAIN,
  verdaccioConfig: {
    storage: '/verdaccio/storage',
    auth: { htpasswd: { file: '/verdaccio/conf/htpasswd' } },
    uplinks: { npmjs: { url: 'https://registry.npmjs.org/' } },
    packages: {
      '@my-org/*': { access: '$authenticated', publish: '$authenticated' },
      '**': { access: '$all', publish: '$authenticated', proxy: 'npmjs' },
    },
  },
});
```

### Managing `htpasswd` Credentials

After deployment, store your `htpasswd`-formatted user entries as a plaintext secret value in the created `verdaccioHTPasswordSecret` in AWS Secrets Manager (multi-line entries for multiple users are supported), then force a new ECS deployment so tasks pick up the updated credentials:

```bash
# Generate an htpasswd entry locally
htpasswd -nbB myuser 'strong-password'

# Store it in Secrets Manager
aws secretsmanager put-secret-value \
  --secret-id <HtpasswdSecretArn> \
  --secret-string "$(htpasswd -nbB myuser 'strong-password')"
```

## API Reference

See [API.md](./API.md) for the complete generated API documentation.

### `VerdaccioServiceProps`

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `verdaccioConfig` | `Record<string, any>` | *(required)* | Verdaccio configuration object serialized to `config.yaml`. |
| `vpc` | `ec2.IVpc` | New VPC | Existing VPC for the ECS Fargate service and EFS file system. |
| `customHostedZone` | `route53.IHostedZone` | `undefined` | Route 53 hosted zone for the alias `A` record (requires `customHostedZoneCertificate`). |
| `customHostedZoneCertificate` | `acm.ICertificate` | `undefined` | ACM certificate for the NLB port `443` TLS listener (requires `customHostedZone`). |
| `recordName` | `string` | Zone apex | Optional subdomain/record name created inside `customHostedZone`. |
| `cpu` | `number` | `1024` | CPU units allocated to the Fargate task. |
| `memoryLimitMiB` | `number` | `4096` | Memory (in MiB) allocated to the Fargate task. |
| `desiredCount` | `number` | `1` | Desired number of Fargate tasks. |
| `publicLoadBalancer` | `boolean` | `true` | Whether the Network Load Balancer is internet-facing. |
| `removalPolicy` | `cdk.RemovalPolicy` | `RETAIN` | Removal policy applied to the EFS file system. |

### Exposed Construct Properties

| Property | Type | Description |
| --- | --- | --- |
| `verdaccioHTPasswordSecret` | `secretsmanager.Secret` | Secrets Manager secret holding the `htpasswd` credentials. |
| `fargateService` | `ecsPatterns.NetworkLoadBalancedFargateService` | The underlying Network Load Balanced Fargate service. |
| `verdaccioEfsFileSystem` | `efs.FileSystem` | The encrypted EFS file system storing Verdaccio packages. |
| `verdaccioEfsAccessPoint` | `efs.AccessPoint` | The EFS access point enforcing POSIX `10001:65533` on `/verdaccio/storage`. |

## Migrating from CDK v1

If you are upgrading from an earlier CDK v1 version of `verdaccio-service-construct`:

1. **AWS CDK v2 & `constructs` v10:** Replace `@aws-cdk/*` dependencies with `aws-cdk-lib` (`>= 2.170.0`) and `constructs` (`>= 10.5.1`).
2. **Interface Props:** `customHostedZone` now accepts `route53.IHostedZone` (instead of concrete `PublicHostedZone`) and `customHostedZoneCertificate` accepts `acm.ICertificate` (instead of concrete `Certificate`), so imported/looked-up resources work directly.
3. **Verdaccio 6 & Non-Root Container:** The bundled Docker image upgraded from `verdaccio/verdaccio:5.2.0` (running as `root`) to `verdaccio/verdaccio:6` running as non-root UID `10001:65533`. Verify your `verdaccioConfig` is compatible with [Verdaccio 6](https://verdaccio.org/docs/migration-guide).
4. **EFS Access Point & IAM Auth (Fixes EFS `access denied` on `127.0.0.1:/`):** The EFS volume now mounts through a dedicated EFS Access Point (`/verdaccio/storage`) with TLS transit encryption and IAM authorization enabled, and the task role is granted `ClientMount` and `ClientWrite` permissions. Existing stacks migrating data from the EFS root `/` should migrate package data under `/verdaccio/storage` on the EFS file system or configure a new EFS file system.
5. **Hardened Security Groups:** Wide-open TCP `0-65535` (`0.0.0.0/0`) and NFS `2049` (`0.0.0.0/0`) security group rules have been removed in favor of port `4873` for Verdaccio and security-group-scoped port `2049` for EFS.

## License

[Apache-2.0](./LICENSE)