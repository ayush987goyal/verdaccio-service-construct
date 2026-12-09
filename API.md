# API Reference <a name="API Reference" id="api-reference"></a>

## Constructs <a name="Constructs" id="Constructs"></a>

### VerdaccioService <a name="VerdaccioService" id="verdaccio-service-construct.VerdaccioService"></a>

- *Implements:* constructs.IConstruct, constructs.IDependable

Deploys a private Verdaccio npm registry on AWS ECS Fargate backed by an encrypted Amazon EFS file system and a Secrets Manager `htpasswd` secret.

#### Initializers <a name="Initializers" id="verdaccio-service-construct.VerdaccioService.Initializer"></a>

```typescript
import { VerdaccioService } from 'verdaccio-service-construct'

new VerdaccioService(scope: Construct, id: string, props: VerdaccioServiceProps)
```

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#verdaccio-service-construct.VerdaccioService.Initializer.parameter.scope">scope</a></code> | <code>constructs.Construct</code> | *No description.* |
| <code><a href="#verdaccio-service-construct.VerdaccioService.Initializer.parameter.id">id</a></code> | <code>string</code> | *No description.* |
| <code><a href="#verdaccio-service-construct.VerdaccioService.Initializer.parameter.props">props</a></code> | <code><a href="#verdaccio-service-construct.VerdaccioServiceProps">VerdaccioServiceProps</a></code> | *No description.* |

---

##### `scope`<sup>Required</sup> <a name="scope" id="verdaccio-service-construct.VerdaccioService.Initializer.parameter.scope"></a>

- *Type:* constructs.Construct

---

##### `id`<sup>Required</sup> <a name="id" id="verdaccio-service-construct.VerdaccioService.Initializer.parameter.id"></a>

- *Type:* string

---

##### `props`<sup>Required</sup> <a name="props" id="verdaccio-service-construct.VerdaccioService.Initializer.parameter.props"></a>

- *Type:* <a href="#verdaccio-service-construct.VerdaccioServiceProps">VerdaccioServiceProps</a>

---

#### Methods <a name="Methods" id="Methods"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#verdaccio-service-construct.VerdaccioService.toString">toString</a></code> | Returns a string representation of this construct. |
| <code><a href="#verdaccio-service-construct.VerdaccioService.with">with</a></code> | Applies one or more mixins to this construct. |

---

##### `toString` <a name="toString" id="verdaccio-service-construct.VerdaccioService.toString"></a>

```typescript
public toString(): string
```

Returns a string representation of this construct.

##### `with` <a name="with" id="verdaccio-service-construct.VerdaccioService.with"></a>

```typescript
public with(mixins: ...IMixin[]): IConstruct
```

Applies one or more mixins to this construct.

Mixins are applied in order. The list of constructs is captured at the
start of the call, so constructs added by a mixin will not be visited.
Use multiple `with()` calls if subsequent mixins should apply to added
constructs.

###### `mixins`<sup>Required</sup> <a name="mixins" id="verdaccio-service-construct.VerdaccioService.with.parameter.mixins"></a>

- *Type:* ...constructs.IMixin[]

The mixins to apply.

---

#### Static Functions <a name="Static Functions" id="Static Functions"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#verdaccio-service-construct.VerdaccioService.isConstruct">isConstruct</a></code> | Checks if `x` is a construct. |

---

##### `isConstruct` <a name="isConstruct" id="verdaccio-service-construct.VerdaccioService.isConstruct"></a>

```typescript
import { VerdaccioService } from 'verdaccio-service-construct'

VerdaccioService.isConstruct(x: any)
```

Checks if `x` is a construct.

Use this method instead of `instanceof` to properly detect `Construct`
instances, even when the construct library is symlinked.

Explanation: in JavaScript, multiple copies of the `constructs` library on
disk are seen as independent, completely different libraries. As a
consequence, the class `Construct` in each copy of the `constructs` library
is seen as a different class, and an instance of one class will not test as
`instanceof` the other class. `npm install` will not create installations
like this, but users may manually symlink construct libraries together or
use a monorepo tool: in those cases, multiple copies of the `constructs`
library can be accidentally installed, and `instanceof` will behave
unpredictably. It is safest to avoid using `instanceof`, and using
this type-testing method instead.

###### `x`<sup>Required</sup> <a name="x" id="verdaccio-service-construct.VerdaccioService.isConstruct.parameter.x"></a>

- *Type:* any

Any object.

---

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#verdaccio-service-construct.VerdaccioService.property.node">node</a></code> | <code>constructs.Node</code> | The tree node. |
| <code><a href="#verdaccio-service-construct.VerdaccioService.property.fargateService">fargateService</a></code> | <code>aws-cdk-lib.aws_ecs_patterns.NetworkLoadBalancedFargateService</code> | The Network Load Balanced ECS Fargate service running Verdaccio. |
| <code><a href="#verdaccio-service-construct.VerdaccioService.property.verdaccioEfsAccessPoint">verdaccioEfsAccessPoint</a></code> | <code>aws-cdk-lib.aws_efs.AccessPoint</code> | The EFS access point enforcing Verdaccio's POSIX UID/GID (`10001:65533`) on `/verdaccio/storage`. |
| <code><a href="#verdaccio-service-construct.VerdaccioService.property.verdaccioEfsFileSystem">verdaccioEfsFileSystem</a></code> | <code>aws-cdk-lib.aws_efs.FileSystem</code> | The encrypted EFS file system persisting Verdaccio package storage. |
| <code><a href="#verdaccio-service-construct.VerdaccioService.property.verdaccioHTPasswordSecret">verdaccioHTPasswordSecret</a></code> | <code>aws-cdk-lib.aws_secretsmanager.Secret</code> | Secrets Manager secret storing the `htpasswd` credentials injected as `HTPASSWD`. |

---

##### `node`<sup>Required</sup> <a name="node" id="verdaccio-service-construct.VerdaccioService.property.node"></a>

```typescript
public readonly node: Node;
```

- *Type:* constructs.Node

The tree node.

---

##### `fargateService`<sup>Required</sup> <a name="fargateService" id="verdaccio-service-construct.VerdaccioService.property.fargateService"></a>

```typescript
public readonly fargateService: NetworkLoadBalancedFargateService;
```

- *Type:* aws-cdk-lib.aws_ecs_patterns.NetworkLoadBalancedFargateService

The Network Load Balanced ECS Fargate service running Verdaccio.

---

##### `verdaccioEfsAccessPoint`<sup>Required</sup> <a name="verdaccioEfsAccessPoint" id="verdaccio-service-construct.VerdaccioService.property.verdaccioEfsAccessPoint"></a>

```typescript
public readonly verdaccioEfsAccessPoint: AccessPoint;
```

- *Type:* aws-cdk-lib.aws_efs.AccessPoint

The EFS access point enforcing Verdaccio's POSIX UID/GID (`10001:65533`) on `/verdaccio/storage`.

---

##### `verdaccioEfsFileSystem`<sup>Required</sup> <a name="verdaccioEfsFileSystem" id="verdaccio-service-construct.VerdaccioService.property.verdaccioEfsFileSystem"></a>

```typescript
public readonly verdaccioEfsFileSystem: FileSystem;
```

- *Type:* aws-cdk-lib.aws_efs.FileSystem

The encrypted EFS file system persisting Verdaccio package storage.

---

##### `verdaccioHTPasswordSecret`<sup>Required</sup> <a name="verdaccioHTPasswordSecret" id="verdaccio-service-construct.VerdaccioService.property.verdaccioHTPasswordSecret"></a>

```typescript
public readonly verdaccioHTPasswordSecret: Secret;
```

- *Type:* aws-cdk-lib.aws_secretsmanager.Secret

Secrets Manager secret storing the `htpasswd` credentials injected as `HTPASSWD`.

---


## Structs <a name="Structs" id="Structs"></a>

### VerdaccioServiceProps <a name="VerdaccioServiceProps" id="verdaccio-service-construct.VerdaccioServiceProps"></a>

Configuration properties for `VerdaccioService`.

#### Initializer <a name="Initializer" id="verdaccio-service-construct.VerdaccioServiceProps.Initializer"></a>

```typescript
import { VerdaccioServiceProps } from 'verdaccio-service-construct'

const verdaccioServiceProps: VerdaccioServiceProps = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.verdaccioConfig">verdaccioConfig</a></code> | <code>{[ key: string ]: any}</code> | Verdaccio configuration object that will be serialized to `config.yaml`. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.cpu">cpu</a></code> | <code>number</code> | The number of CPU units used by the Fargate task. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.customHostedZone">customHostedZone</a></code> | <code>aws-cdk-lib.aws_route53.IHostedZone</code> | Existing Route 53 hosted zone in which to create an alias A record pointing to the Verdaccio Network Load Balancer. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.customHostedZoneCertificate">customHostedZoneCertificate</a></code> | <code>aws-cdk-lib.aws_certificatemanager.ICertificate</code> | ACM certificate used for the TLS (port 443) listener on the Network Load Balancer. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.desiredCount">desiredCount</a></code> | <code>number</code> | The desired number of Fargate tasks to run. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.memoryLimitMiB">memoryLimitMiB</a></code> | <code>number</code> | The amount (in MiB) of memory used by the Fargate task. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.publicLoadBalancer">publicLoadBalancer</a></code> | <code>boolean</code> | Whether the Network Load Balancer is internet-facing. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.recordName">recordName</a></code> | <code>string</code> | Optional subdomain or record name to create inside `customHostedZone`. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.removalPolicy">removalPolicy</a></code> | <code>aws-cdk-lib.RemovalPolicy</code> | Removal policy applied to the EFS file system. |
| <code><a href="#verdaccio-service-construct.VerdaccioServiceProps.property.vpc">vpc</a></code> | <code>aws-cdk-lib.aws_ec2.IVpc</code> | Existing VPC in which to deploy the ECS Fargate service and EFS file system. |

---

##### `verdaccioConfig`<sup>Required</sup> <a name="verdaccioConfig" id="verdaccio-service-construct.VerdaccioServiceProps.property.verdaccioConfig"></a>

```typescript
public readonly verdaccioConfig: {[ key: string ]: any};
```

- *Type:* {[ key: string ]: any}

Verdaccio configuration object that will be serialized to `config.yaml`.

> [https://verdaccio.org/docs/configuration](https://verdaccio.org/docs/configuration)

---

##### `cpu`<sup>Optional</sup> <a name="cpu" id="verdaccio-service-construct.VerdaccioServiceProps.property.cpu"></a>

```typescript
public readonly cpu: number;
```

- *Type:* number
- *Default:* 1024

The number of CPU units used by the Fargate task.

---

##### `customHostedZone`<sup>Optional</sup> <a name="customHostedZone" id="verdaccio-service-construct.VerdaccioServiceProps.property.customHostedZone"></a>

```typescript
public readonly customHostedZone: IHostedZone;
```

- *Type:* aws-cdk-lib.aws_route53.IHostedZone
- *Default:* No Route 53 DNS record or TLS listener is created.

Existing Route 53 hosted zone in which to create an alias A record pointing to the Verdaccio Network Load Balancer.

Must be provided together with `customHostedZoneCertificate` to enable TLS (port 443).

---

##### `customHostedZoneCertificate`<sup>Optional</sup> <a name="customHostedZoneCertificate" id="verdaccio-service-construct.VerdaccioServiceProps.property.customHostedZoneCertificate"></a>

```typescript
public readonly customHostedZoneCertificate: ICertificate;
```

- *Type:* aws-cdk-lib.aws_certificatemanager.ICertificate
- *Default:* No TLS listener is created.

ACM certificate used for the TLS (port 443) listener on the Network Load Balancer.

Must be provided together with `customHostedZone` to enable TLS (port 443).

---

##### `desiredCount`<sup>Optional</sup> <a name="desiredCount" id="verdaccio-service-construct.VerdaccioServiceProps.property.desiredCount"></a>

```typescript
public readonly desiredCount: number;
```

- *Type:* number
- *Default:* 1

The desired number of Fargate tasks to run.

---

##### `memoryLimitMiB`<sup>Optional</sup> <a name="memoryLimitMiB" id="verdaccio-service-construct.VerdaccioServiceProps.property.memoryLimitMiB"></a>

```typescript
public readonly memoryLimitMiB: number;
```

- *Type:* number
- *Default:* 4096

The amount (in MiB) of memory used by the Fargate task.

---

##### `publicLoadBalancer`<sup>Optional</sup> <a name="publicLoadBalancer" id="verdaccio-service-construct.VerdaccioServiceProps.property.publicLoadBalancer"></a>

```typescript
public readonly publicLoadBalancer: boolean;
```

- *Type:* boolean
- *Default:* true

Whether the Network Load Balancer is internet-facing.

When set to `false`, the Fargate service security group restricts port 4873
ingress to the VPC CIDR block.

---

##### `recordName`<sup>Optional</sup> <a name="recordName" id="verdaccio-service-construct.VerdaccioServiceProps.property.recordName"></a>

```typescript
public readonly recordName: string;
```

- *Type:* string
- *Default:* Apex record of `customHostedZone`.

Optional subdomain or record name to create inside `customHostedZone`.

---

##### `removalPolicy`<sup>Optional</sup> <a name="removalPolicy" id="verdaccio-service-construct.VerdaccioServiceProps.property.removalPolicy"></a>

```typescript
public readonly removalPolicy: RemovalPolicy;
```

- *Type:* aws-cdk-lib.RemovalPolicy
- *Default:* cdk.RemovalPolicy.RETAIN

Removal policy applied to the EFS file system.

---

##### `vpc`<sup>Optional</sup> <a name="vpc" id="verdaccio-service-construct.VerdaccioServiceProps.property.vpc"></a>

```typescript
public readonly vpc: IVpc;
```

- *Type:* aws-cdk-lib.aws_ec2.IVpc
- *Default:* A new VPC is created.

Existing VPC in which to deploy the ECS Fargate service and EFS file system.

---



