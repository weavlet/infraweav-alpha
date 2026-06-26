import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';

export function migrate() {
  const dbPath = process.env.DB_PATH || './data/infraweav.db';
  const dir = dirname(dbPath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const sqlite = new Database(dbPath);

  // Create tables
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS cloud_connections (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      project_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      credentials_encrypted TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      provider_config TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      connection_id TEXT NOT NULL REFERENCES cloud_connections(id),
      provider_resource_id TEXT NOT NULL,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      region TEXT NOT NULL,
      zone TEXT NOT NULL DEFAULT '',
      machine_type TEXT NOT NULL DEFAULT '',
      metadata TEXT,
      pulumi_stack TEXT,
      outputs TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      connection_id TEXT,
      resource_id TEXT,
      action TEXT NOT NULL,
      actor TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT,
      metadata TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      key_hash TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER
    );
  `);

  // Run migrations for existing databases (add new columns if missing)
  const columns = sqlite.prepare("PRAGMA table_info(resources)").all() as { name: string }[];
  const columnNames = columns.map(c => c.name);

  if (!columnNames.includes('pulumi_stack')) {
    sqlite.exec('ALTER TABLE resources ADD COLUMN pulumi_stack TEXT');
  }
  if (!columnNames.includes('outputs')) {
    sqlite.exec('ALTER TABLE resources ADD COLUMN outputs TEXT');
  }

  const connColumns = sqlite.prepare("PRAGMA table_info(cloud_connections)").all() as { name: string }[];
  const connColumnNames = connColumns.map(c => c.name);

  if (!connColumnNames.includes('provider_config')) {
    sqlite.exec('ALTER TABLE cloud_connections ADD COLUMN provider_config TEXT');
  }

  sqlite.close();
  console.log('Database migrated successfully');
}
