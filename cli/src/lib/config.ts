import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

interface Config {
  apiUrl: string;
  apiKey: string;
}

const CONFIG_DIR = join(homedir(), '.infraweav');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG: Config = {
  apiUrl: 'http://localhost:4000',
  apiKey: '',
};

export function getConfig(): Config {
  try {
    if (!existsSync(CONFIG_FILE)) return DEFAULT_CONFIG;
    const raw = readFileSync(CONFIG_FILE, 'utf-8');
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function setConfig(updates: Partial<Config>): void {
  const current = getConfig();
  const updated = { ...current, ...updates };
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
  writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2));
}
