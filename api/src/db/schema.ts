import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const cloudConnections = sqliteTable('cloud_connections', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull(), // 'gcp' | 'aws' | 'azure'
  projectId: text('project_id').notNull(), // GCP project ID, AWS account ID, Azure subscription ID
  displayName: text('display_name').notNull(),
  credentialsEncrypted: text('credentials_encrypted').notNull(),
  status: text('status').notNull().default('active'), // 'active' | 'error' | 'disconnected'
  providerConfig: text('provider_config'), // JSON: default region, resource group, etc.
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const resources = sqliteTable('resources', {
  id: text('id').primaryKey(),
  connectionId: text('connection_id').notNull().references(() => cloudConnections.id),
  providerResourceId: text('provider_resource_id').notNull(),
  type: text('type').notNull(), // resource category: 'vm' | 'database' | 'networking' | 'storage' | 'containers' | 'serverless' | 'queues'
  name: text('name').notNull(),
  status: text('status').notNull(), // 'running' | 'stopped' | 'provisioning' | 'terminated' | 'error' | 'creating' | 'deleting'
  region: text('region').notNull(),
  zone: text('zone').notNull().default(''),
  machineType: text('machine_type').notNull().default(''),
  metadata: text('metadata'), // JSON blob: provider-specific details
  pulumiStack: text('pulumi_stack'), // Pulumi stack name for lifecycle management
  outputs: text('outputs'), // JSON: standardized provider outputs (endpoints, IPs, connection strings)
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const activityLogs = sqliteTable('activity_logs', {
  id: text('id').primaryKey(),
  connectionId: text('connection_id'),
  resourceId: text('resource_id'),
  action: text('action').notNull(), // 'vm.create' | 'database.create' | 'storage.delete' | etc.
  actor: text('actor').notNull(), // 'dashboard' | 'cli' | 'mcp' | 'system'
  status: text('status').notNull(), // 'success' | 'failed' | 'in_progress'
  message: text('message'),
  metadata: text('metadata'), // JSON blob
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const apiKeys = sqliteTable('api_keys', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  keyHash: text('key_hash').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  lastUsedAt: integer('last_used_at', { mode: 'timestamp' }),
});
