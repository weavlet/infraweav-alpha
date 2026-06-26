// ---------------------------------------------------------------------------
// Azure Database — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureDatabaseConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import { DEFAULTS } from './constants.js';

const azureDatabaseModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const dbConfig = config as AzureDatabaseConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = dbConfig.name;
      const engine = dbConfig.engine || DEFAULTS.database.engine;
      const skuName = dbConfig.skuName || DEFAULTS.database.skuName;
      const storageSizeGb = dbConfig.storageSizeGb || DEFAULTS.database.storageSizeGb;
      const version = dbConfig.version || DEFAULTS.database.version;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: dbConfig.region,
      });

      if (engine === 'cosmosdb') {
        // Cosmos DB account
        const account = new azure.cosmosdb.DatabaseAccount(`${namePrefix}-cosmos`, {
          accountName: namePrefix.toLowerCase().replace(/[^a-z0-9-]/g, ''),
          resourceGroupName: resourceGroup.name,
          location: resourceGroup.location,
          databaseAccountOfferType: 'Standard',
          kind: 'GlobalDocumentDB',
          consistencyPolicy: {
            defaultConsistencyLevel: 'Session',
          },
          locations: [
            {
              locationName: dbConfig.region,
              failoverPriority: 0,
            },
          ],
        });

        return {
          serverId: account.id,
          fqdn: account.documentEndpoint,
          port: '443',
          connectionString: account.documentEndpoint.apply(
            (endpoint: string) => endpoint ?? '',
          ),
          resourceGroupName: resourceGroup.name,
        };
      } else if (engine === 'mysql') {
        // Azure Database for MySQL Flexible Server
        const server = new azure.dbformysql.Server(`${namePrefix}-mysql`, {
          serverName: namePrefix.toLowerCase().replace(/[^a-z0-9-]/g, ''),
          resourceGroupName: resourceGroup.name,
          location: resourceGroup.location,
          sku: {
            name: skuName,
            tier: skuName.startsWith('Standard_B') ? 'Burstable' : 'GeneralPurpose',
          },
          administratorLogin: dbConfig.adminUsername,
          administratorLoginPassword: dbConfig.adminPassword,
          version: (dbConfig.version || '8.0.21') as any,
          storage: {
            storageSizeGB: storageSizeGb,
          },
        });

        // Firewall rule to allow Azure services
        new azure.dbformysql.FirewallRule(`${namePrefix}-mysql-fw-azure`, {
          firewallRuleName: 'AllowAzureServices',
          resourceGroupName: resourceGroup.name,
          serverName: server.name,
          startIpAddress: '0.0.0.0',
          endIpAddress: '0.0.0.0',
        });

        return {
          serverId: server.id,
          fqdn: server.fullyQualifiedDomainName,
          port: '3306',
          connectionString: server.fullyQualifiedDomainName.apply(
            (fqdn) => fqdn
              ? `Server=${fqdn};Port=3306;Uid=${dbConfig.adminUsername};Pwd=${dbConfig.adminPassword};`
              : '',
          ),
          resourceGroupName: resourceGroup.name,
        };
      } else {
        // Azure Database for PostgreSQL Flexible Server (default)
        const server = new azure.dbforpostgresql.Server(`${namePrefix}-pg`, {
          serverName: namePrefix.toLowerCase().replace(/[^a-z0-9-]/g, ''),
          resourceGroupName: resourceGroup.name,
          location: resourceGroup.location,
          sku: {
            name: skuName,
            tier: skuName.startsWith('Standard_B') ? 'Burstable' : 'GeneralPurpose',
          },
          administratorLogin: dbConfig.adminUsername,
          administratorLoginPassword: dbConfig.adminPassword,
          version: version as any,
          storage: {
            storageSizeGB: storageSizeGb,
          },
        });

        // Firewall rule to allow Azure services
        new azure.dbforpostgresql.FirewallRule(`${namePrefix}-pg-fw-azure`, {
          firewallRuleName: 'AllowAzureServices',
          resourceGroupName: resourceGroup.name,
          serverName: server.name,
          startIpAddress: '0.0.0.0',
          endIpAddress: '0.0.0.0',
        });

        return {
          serverId: server.id,
          fqdn: server.fullyQualifiedDomainName,
          port: '5432',
          connectionString: server.fullyQualifiedDomainName.apply(
            (fqdn) => fqdn
              ? `postgresql://${dbConfig.adminUsername}:${dbConfig.adminPassword}@${fqdn}:5432/postgres?sslmode=require`
              : '',
          ),
          resourceGroupName: resourceGroup.name,
        };
      }
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['serverId']?.value as string) ?? '',
      status: 'running',
      endpoints: {
        host: (outputs['fqdn']?.value as string) ?? '',
        port: (outputs['port']?.value as string) ?? '',
        connectionString: (outputs['connectionString']?.value as string) ?? '',
      },
      providerMetadata: {
        fqdn: outputs['fqdn']?.value ?? '',
        port: outputs['port']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureDatabaseModule;
