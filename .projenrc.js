const { awscdk, javascript } = require('projen');
const project = new awscdk.AwsCdkConstructLibrary({
  author: 'Ayush Goyal',
  authorAddress: 'ayush987goyal@gmail.com',
  cdkVersion: '2.170.0',
  defaultReleaseBranch: 'main',
  majorVersion: 2,
  packageManager: javascript.NodePackageManager.YARN_CLASSIC,
  jsiiVersion: '~5.9.0',
  typescriptVersion: '~5.9.0',
  projenUpgradeSecret: 'PROJEN_GITHUB_TOKEN',

  name: 'verdaccio-service-construct',
  description: 'AWS CDK construct for deploying a Verdaccio private npm registry on ECS Fargate with EFS storage.',
  repositoryUrl: 'https://github.com/ayush987goyal/verdaccio-service-construct.git',
  keywords: [
    'cdk',
    'aws-cdk',
    'verdaccio',
    'ecs',
    'fargate',
    'efs',
    'npm-registry',
  ],

  bundledDeps: [
    'yaml@^2.8.0',
  ],

  minNodeVersion: '20.0.0',
  workflowNodeVersion: '24.x',
  npmTrustedPublishing: true,

  autoApproveOptions: {
    allowedUsernames: ['ayush987goyal'],
    secret: 'GITHUB_TOKEN',
  },
  autoApproveUpgrades: true,
});

// Copy Docker assets into lib/assets so consumers installing the compiled package have them
project.compileTask.exec(
  'node -e "require(\'fs\').cpSync(\'src/assets\', \'lib/assets\', { recursive: true })"',
);
project.npmignore.addPatterns('!/lib/assets/**');

project.synth();
