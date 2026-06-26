// ---------------------------------------------------------------------------
// AWS Database (RDS) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsDatabaseConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import { DATABASE_DEFAULTS, RDS_ENGINE_MAP } from './constants.js';

const awsDatabaseModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const dbConfig = config as AwsDatabaseConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = dbConfig.name;
      const engineInfo = RDS_ENGINE_MAP[dbConfig.engine] ?? RDS_ENGINE_MAP['postgres'];

      // --- DB Subnet Group ---
      // Fetch default VPC subnets so the RDS instance can be placed
      const defaultVpc = await aws.ec2.getVpc({ default: true });
      const defaultSubnets = await aws.ec2.getSubnets({
        filters: [{ name: 'vpc-id', values: [defaultVpc.id] }],
      });

      const subnetGroup = new aws.rds.SubnetGroup(`${namePrefix}-subnet-group`, {
        subnetIds: defaultSubnets.ids,
        tags: { Name: `${namePrefix}-subnet-group`, ManagedBy: 'infraweav' },
      });

      // --- Security Group for RDS ---
      const dbPort = dbConfig.engine === 'postgres' ? 5432 : 3306;

      const securityGroup = new aws.ec2.SecurityGroup(`${namePrefix}-db-sg`, {
        vpcId: defaultVpc.id,
        description: `Security group for RDS instance ${namePrefix}`,
        ingress: [
          {
            protocol: 'tcp',
            fromPort: dbPort,
            toPort: dbPort,
            cidrBlocks: ['0.0.0.0/0'],
            description: `${dbConfig.engine} access`,
          },
        ],
        egress: [
          {
            protocol: '-1',
            fromPort: 0,
            toPort: 0,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'Allow all outbound',
          },
        ],
        tags: { Name: `${namePrefix}-db-sg`, ManagedBy: 'infraweav' },
      });

      // --- RDS Instance ---
      const rdsInstance = new aws.rds.Instance(`${namePrefix}-rds`, {
        engine: engineInfo.family,
        engineVersion: dbConfig.engineVersion || engineInfo.defaultVersion,
        instanceClass: dbConfig.instanceClass || DATABASE_DEFAULTS.instanceClass,
        allocatedStorage: dbConfig.allocatedStorageGb || DATABASE_DEFAULTS.allocatedStorageGb,
        dbName: dbConfig.dbName,
        username: dbConfig.masterUsername,
        password: dbConfig.masterPassword,
        dbSubnetGroupName: subnetGroup.name,
        vpcSecurityGroupIds: [securityGroup.id],
        multiAz: dbConfig.multiAz ?? DATABASE_DEFAULTS.multiAz,
        publiclyAccessible: true,
        storageEncrypted: true,
        skipFinalSnapshot: true,
        tags: { Name: namePrefix, ManagedBy: 'infraweav' },
      });

      // --- Outputs ---
      return {
        dbInstanceId: rdsInstance.id,
        endpoint: rdsInstance.endpoint,
        address: rdsInstance.address,
        port: rdsInstance.port,
        dbName: rdsInstance.dbName,
        engine: rdsInstance.engine,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    const address = outputs['address']?.value as string ?? '';
    const port = outputs['port']?.value ?? '';

    return {
      providerResourceId: outputs['dbInstanceId']?.value as string ?? '',
      status: 'available',
      endpoints: {
        endpoint: outputs['endpoint']?.value as string ?? '',
        connectionString: `${address}:${port}`,
      },
      providerMetadata: {
        dbName: outputs['dbName']?.value ?? '',
        engine: outputs['engine']?.value ?? '',
        port: port,
      },
    };
  },
};

export default awsDatabaseModule;
