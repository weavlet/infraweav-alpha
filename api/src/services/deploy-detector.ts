import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export type ProjectType = 'nextjs' | 'node' | 'docker' | 'python' | 'unknown';

export interface DeployCommands {
  type: ProjectType;
  commands: string[];
}

export interface ProjectDetection {
  type: ProjectType;
  /** What to install on the VM via apt/curl */
  vmDeps: 'node-only' | 'node-and-docker' | 'python' | 'docker-only';
  /** Whether we build locally and upload the build output */
  localBuild: boolean;
}

/**
 * Detect project type from a local directory by reading actual file contents.
 */
export function detectProjectType(localPath: string): ProjectDetection {
  if (existsSync(join(localPath, 'Dockerfile'))) {
    return { type: 'docker', vmDeps: 'docker-only', localBuild: false };
  }

  if (existsSync(join(localPath, 'package.json'))) {
    try {
      const pkg = JSON.parse(readFileSync(join(localPath, 'package.json'), 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (deps['next']) {
        return { type: 'nextjs', vmDeps: 'node-only', localBuild: true };
      }
    } catch {}
    return { type: 'node', vmDeps: 'node-only', localBuild: false };
  }

  if (existsSync(join(localPath, 'requirements.txt'))) {
    return { type: 'python', vmDeps: 'python', localBuild: false };
  }

  return { type: 'unknown', vmDeps: 'node-only', localBuild: false };
}

/**
 * Detect project type from a list of filenames (for git-cloned repos on VM).
 */
export function detectFromFileList(files: string[]): ProjectType {
  if (files.includes('Dockerfile')) return 'docker';
  if (files.includes('package.json')) return 'node'; // can't distinguish next without reading contents
  if (files.includes('requirements.txt')) return 'python';
  return 'unknown';
}

/**
 * Get the install commands for VM dependencies.
 */
export function getInstallCommands(vmDeps: ProjectDetection['vmDeps']): string {
  switch (vmDeps) {
    case 'node-only':
      return [
        'sudo apt-get update -qq',
        'sudo apt-get install -y -qq curl',
        'curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -',
        'sudo apt-get install -y -qq nodejs',
        'sudo mkdir -p /app && sudo chown $(whoami):$(whoami) /app',
      ].join(' && ');
    case 'node-and-docker':
      return [
        'sudo apt-get update -qq',
        'sudo apt-get install -y -qq git curl',
        'curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -',
        'sudo apt-get install -y -qq nodejs',
        'curl -fsSL https://get.docker.com | sudo sh',
        'sudo mkdir -p /app && sudo chown $(whoami):$(whoami) /app',
      ].join(' && ');
    case 'docker-only':
      return [
        'sudo apt-get update -qq',
        'sudo apt-get install -y -qq curl',
        'curl -fsSL https://get.docker.com | sudo sh',
        'sudo mkdir -p /app && sudo chown $(whoami):$(whoami) /app',
      ].join(' && ');
    case 'python':
      return [
        'sudo apt-get update -qq',
        'sudo apt-get install -y -qq python3 python3-pip',
        'sudo mkdir -p /app && sudo chown $(whoami):$(whoami) /app',
      ].join(' && ');
  }
}

/**
 * Build deploy commands to run on the VM after code is uploaded.
 */
export function buildDeployCommands(
  type: ProjectType,
  port: number,
  envVars: Record<string, string>
): DeployCommands {
  const envLines = Object.entries(envVars)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const envCommand = envLines
    ? `cat > /app/.env << 'ENVEOF'\n${envLines}\nPORT=${port}\nENVEOF`
    : `echo "PORT=${port}" > /app/.env`;

  switch (type) {
    case 'nextjs':
      // Standalone build already uploaded — just run it
      return {
        type: 'nextjs',
        commands: [
          envCommand,
          `cd /app && PORT=${port} HOSTNAME=0.0.0.0 node server.js > /tmp/app.log 2>&1 < /dev/null &`,
        ],
      };

    case 'docker':
      return {
        type: 'docker',
        commands: [
          envCommand,
          `cd /app && sudo docker build -t app .`,
          `sudo docker run -d -p ${port}:${port} --env-file /app/.env --name app-container app`,
        ],
      };

    case 'node':
      return {
        type: 'node',
        commands: [
          envCommand,
          'cd /app && npm install --production',
          'cd /app && (npm run build 2>/dev/null || true)',
          `cd /app && (npx -y pm2 start npm --name app -- start 2>/dev/null || (PORT=${port} HOSTNAME=0.0.0.0 nohup npm start > /tmp/app.log 2>&1 & disown && sleep 2))`,
        ],
      };

    case 'python':
      return {
        type: 'python',
        commands: [
          envCommand,
          'cd /app && pip3 install -r requirements.txt',
          `cd /app && PORT=${port} nohup python3 app.py > /tmp/app.log 2>&1 & disown && sleep 1`,
        ],
      };

    default:
      return {
        type: 'unknown',
        commands: [envCommand, 'echo "Unknown project type. No auto-deploy possible."'],
      };
  }
}
