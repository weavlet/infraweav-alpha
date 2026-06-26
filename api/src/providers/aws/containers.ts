// ---------------------------------------------------------------------------
// AWS Containers (ECS Fargate / EKS) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsContainersConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { CONTAINERS_DEFAULTS } from './constants.js';

const awsContainersModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const containerConfig = config as AwsContainersConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = containerConfig.name;

      if (containerConfig.mode === 'eks') {
        // ---------------------------------------------------------------
        // EKS Cluster with managed node group
        // ---------------------------------------------------------------

        // IAM Role for EKS cluster
        const clusterRole = new aws.iam.Role(`${namePrefix}-eks-role`, {
          assumeRolePolicy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [{
              Action: 'sts:AssumeRole',
              Effect: 'Allow',
              Principal: { Service: 'eks.amazonaws.com' },
            }],
          }),
          tags: { Name: `${namePrefix}-eks-role`, ManagedBy: 'infraweav' },
        });

        new aws.iam.RolePolicyAttachment(`${namePrefix}-eks-cluster-policy`, {
          role: clusterRole.name,
          policyArn: 'arn:aws:iam::aws:policy/AmazonEKSClusterPolicy',
        });

        // Fetch default VPC and subnets for the cluster
        const defaultVpc = await aws.ec2.getVpc({ default: true });
        const defaultSubnets = await aws.ec2.getSubnets({
          filters: [{ name: 'vpc-id', values: [defaultVpc.id] }],
        });

        // EKS Cluster
        const cluster = new aws.eks.Cluster(`${namePrefix}-eks`, {
          roleArn: clusterRole.arn,
          vpcConfig: {
            subnetIds: defaultSubnets.ids,
          },
          tags: { Name: `${namePrefix}-eks`, ManagedBy: 'infraweav' },
        });

        // IAM Role for node group
        const nodeRole = new aws.iam.Role(`${namePrefix}-node-role`, {
          assumeRolePolicy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [{
              Action: 'sts:AssumeRole',
              Effect: 'Allow',
              Principal: { Service: 'ec2.amazonaws.com' },
            }],
          }),
          tags: { Name: `${namePrefix}-node-role`, ManagedBy: 'infraweav' },
        });

        const nodePolicies = [
          'arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy',
          'arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy',
          'arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly',
        ];
        for (const [i, policyArn] of nodePolicies.entries()) {
          new aws.iam.RolePolicyAttachment(`${namePrefix}-node-policy-${i}`, {
            role: nodeRole.name,
            policyArn,
          });
        }

        // Managed Node Group
        new aws.eks.NodeGroup(`${namePrefix}-node-group`, {
          clusterName: cluster.name,
          nodeRoleArn: nodeRole.arn,
          subnetIds: defaultSubnets.ids,
          instanceTypes: [containerConfig.nodeInstanceType ?? CONTAINERS_DEFAULTS.nodeInstanceType],
          scalingConfig: {
            desiredSize: containerConfig.nodeCount ?? CONTAINERS_DEFAULTS.nodeCount,
            minSize: 1,
            maxSize: (containerConfig.nodeCount ?? CONTAINERS_DEFAULTS.nodeCount) * 2,
          },
          tags: { Name: `${namePrefix}-node-group`, ManagedBy: 'infraweav' },
        });

        // Outputs
        return {
          clusterName: cluster.name,
          clusterEndpoint: cluster.endpoint,
          clusterArn: cluster.arn,
          kubeconfig: pulumi.interpolate`aws eks update-kubeconfig --name ${cluster.name} --region ${containerConfig.region}`,
          mode: 'eks' as const,
        };

      } else {
        // ---------------------------------------------------------------
        // ECS Fargate — Cluster + Task Definition + Service
        // ---------------------------------------------------------------

        // ECS Cluster
        const cluster = new aws.ecs.Cluster(`${namePrefix}-cluster`, {
          settings: [{ name: 'containerInsights', value: 'enabled' }],
          tags: { Name: `${namePrefix}-cluster`, ManagedBy: 'infraweav' },
        });

        // IAM execution role for Fargate tasks
        const executionRole = new aws.iam.Role(`${namePrefix}-exec-role`, {
          assumeRolePolicy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [{
              Action: 'sts:AssumeRole',
              Effect: 'Allow',
              Principal: { Service: 'ecs-tasks.amazonaws.com' },
            }],
          }),
          tags: { Name: `${namePrefix}-exec-role`, ManagedBy: 'infraweav' },
        });

        new aws.iam.RolePolicyAttachment(`${namePrefix}-exec-policy`, {
          role: executionRole.name,
          policyArn: 'arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy',
        });

        // Task definition
        const cpu = String(containerConfig.cpu ?? CONTAINERS_DEFAULTS.cpu);
        const memory = String(containerConfig.memory ?? CONTAINERS_DEFAULTS.memory);
        const image = containerConfig.image ?? 'nginx:latest';

        const taskDefinition = new aws.ecs.TaskDefinition(`${namePrefix}-task`, {
          family: namePrefix,
          networkMode: 'awsvpc',
          requiresCompatibilities: ['FARGATE'],
          cpu,
          memory,
          executionRoleArn: executionRole.arn,
          containerDefinitions: JSON.stringify([
            {
              name: namePrefix,
              image,
              essential: true,
              portMappings: [{ containerPort: 80, protocol: 'tcp' }],
              logConfiguration: {
                logDriver: 'awslogs',
                options: {
                  'awslogs-group': `/ecs/${namePrefix}`,
                  'awslogs-region': containerConfig.region,
                  'awslogs-stream-prefix': 'ecs',
                  'awslogs-create-group': 'true',
                },
              },
            },
          ]),
          tags: { Name: `${namePrefix}-task`, ManagedBy: 'infraweav' },
        });

        // Fetch default VPC and subnets
        const defaultVpc = await aws.ec2.getVpc({ default: true });
        const defaultSubnets = await aws.ec2.getSubnets({
          filters: [{ name: 'vpc-id', values: [defaultVpc.id] }],
        });

        // Security group for the service
        const serviceSg = new aws.ec2.SecurityGroup(`${namePrefix}-svc-sg`, {
          vpcId: defaultVpc.id,
          description: `ECS service security group for ${namePrefix}`,
          ingress: [{
            protocol: 'tcp',
            fromPort: 80,
            toPort: 80,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'HTTP',
          }],
          egress: [{
            protocol: '-1',
            fromPort: 0,
            toPort: 0,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'Allow all outbound',
          }],
          tags: { Name: `${namePrefix}-svc-sg`, ManagedBy: 'infraweav' },
        });

        // ECS Service
        const service = new aws.ecs.Service(`${namePrefix}-service`, {
          cluster: cluster.arn,
          taskDefinition: taskDefinition.arn,
          desiredCount: containerConfig.desiredCount ?? CONTAINERS_DEFAULTS.desiredCount,
          launchType: 'FARGATE',
          networkConfiguration: {
            subnets: defaultSubnets.ids,
            securityGroups: [serviceSg.id],
            assignPublicIp: true,
          },
          tags: { Name: `${namePrefix}-service`, ManagedBy: 'infraweav' },
        });

        // Outputs
        return {
          clusterName: cluster.name,
          clusterArn: cluster.arn,
          serviceName: service.name,
          taskDefinitionArn: taskDefinition.arn,
          mode: 'ecs' as const,
        };
      }
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    const mode = outputs['mode']?.value as string ?? 'ecs';

    if (mode === 'eks') {
      return {
        providerResourceId: outputs['clusterArn']?.value as string ?? '',
        status: 'active',
        endpoints: {
          clusterEndpoint: outputs['clusterEndpoint']?.value as string ?? '',
        },
        providerMetadata: {
          clusterName: outputs['clusterName']?.value ?? '',
          kubeconfig: outputs['kubeconfig']?.value ?? '',
          mode: 'eks',
        },
      };
    }

    return {
      providerResourceId: outputs['clusterArn']?.value as string ?? '',
      status: 'active',
      endpoints: {},
      providerMetadata: {
        clusterName: outputs['clusterName']?.value ?? '',
        serviceName: outputs['serviceName']?.value ?? '',
        taskDefinitionArn: outputs['taskDefinitionArn']?.value ?? '',
        mode: 'ecs',
      },
    };
  },
};

export default awsContainersModule;
