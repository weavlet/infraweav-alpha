import type { ProviderModule, ProviderOutputs, GcpDatabaseConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';

const gcpDatabaseModule: ProviderModule = {
  buildProgram(config) {
    const dbConfig = config as GcpDatabaseConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: dbConfig.region,
      });

      const databaseVersion = dbConfig.engine === 'postgres'
        ? dbConfig.version || 'POSTGRES_15'
        : dbConfig.version || 'MYSQL_8_0';

      const instance = new gcp.sql.DatabaseInstance(
        dbConfig.name,
        {
          name: dbConfig.name,
          databaseVersion,
          region: dbConfig.region,
          deletionProtection: false,
          settings: {
            tier: dbConfig.tier,
            diskSize: dbConfig.storageSizeGb,
            diskType: 'PD_SSD',
            availabilityType: dbConfig.highAvailability ? 'REGIONAL' : 'ZONAL',
            backupConfiguration: {
              enabled: true,
              startTime: '03:00',
            },
            ipConfiguration: {
              ipv4Enabled: true,
              authorizedNetworks: [
                {
                  name: 'allow-all',
                  value: '0.0.0.0/0',
                },
              ],
            },
          },
        },
        { provider },
      );

      const database = new gcp.sql.Database(
        `${dbConfig.name}-db`,
        {
          name: `${dbConfig.name}-db`,
          instance: instance.name,
        },
        { provider, dependsOn: [instance] },
      );

      // Generate a random password
      const random = await import('@pulumi/random');
      const dbPassword = new random.RandomPassword(`${dbConfig.name}-pass`, {
        length: 24,
        special: true,
        overrideSpecial: '!#$%&*()-_=+[]{}:?',
      });

      const user = new gcp.sql.User(
        `${dbConfig.name}-user`,
        {
          name: 'infraweav',
          instance: instance.name,
          password: dbPassword.result,
        },
        { provider, dependsOn: [instance] },
      );

      const defaultPort = dbConfig.engine === 'postgres' ? '5432' : '3306';

      return {
        instanceName: instance.name,
        connectionName: instance.connectionName,
        publicIp: instance.publicIpAddress,
        privateIp: instance.privateIpAddress,
        databaseName: database.name,
        userName: user.name,
        password: pulumi.secret(dbPassword.result),
        engine: dbConfig.engine,
        connectionString: pulumi.interpolate`${dbConfig.engine}://infraweav:${dbPassword.result}@${instance.publicIpAddress}:${defaultPort}/${dbConfig.name}-db`,
        selfLink: instance.selfLink,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['instanceName']?.value as string,
      status: 'running',
      endpoints: {
        publicIp: (outputs['publicIp']?.value as string) || '',
        privateIp: (outputs['privateIp']?.value as string) || '',
        connectionString: (outputs['connectionString']?.value as string) || '',
        connectionName: (outputs['connectionName']?.value as string) || '',
      },
      providerMetadata: {
        engine: outputs['engine']?.value as string,
        databaseName: outputs['databaseName']?.value as string,
        userName: outputs['userName']?.value as string,
        password: outputs['password']?.value as string,
        selfLink: outputs['selfLink']?.value as string,
      },
    };
  },
};

export default gcpDatabaseModule;
