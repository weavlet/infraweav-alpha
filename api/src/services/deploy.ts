import { generateKeyPairSync } from 'crypto';
import { Client as SSHClient } from 'ssh2';
import { getConnectionWithCredentials } from '../routes/connections.js';
import * as gcpCompute from './gcp/compute.js';
import { getBillingInfo } from './gcp/billing.js';
import { logActivity } from './activity.js';
import {
  detectProjectType,
  detectFromFileList,
  getInstallCommands,
  buildDeployCommands,
  type ProjectDetection,
} from './deploy-detector.js';
import { nanoid } from 'nanoid';
import { db, schema } from '../db/index.js';
import type { DeployInput } from '../lib/types.js';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { spawn, execSync } from 'child_process';

export interface DeployResult {
  url: string;
  vmName: string;
  externalIp: string;
  resourceId: string;
  status: string;
}

function generateRSAKeyPair(): { publicKey: string; privateKey: string } {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  });
  return { publicKey, privateKey };
}

function pemToSSH(pemPublicKey: string): string {
  const stripped = pemPublicKey
    .replace('-----BEGIN RSA PUBLIC KEY-----', '')
    .replace('-----END RSA PUBLIC KEY-----', '')
    .replace(/\n/g, '');
  const derBuffer = Buffer.from(stripped, 'base64');

  const typeStr = 'ssh-rsa';
  const typeBuffer = Buffer.alloc(4 + typeStr.length);
  typeBuffer.writeUInt32BE(typeStr.length, 0);
  typeBuffer.write(typeStr, 4);

  let offset = 0;
  offset++;
  const seqLen = readDERLength(derBuffer, offset);
  offset += seqLen.bytesRead;
  offset++;
  const nLen = readDERLength(derBuffer, offset);
  offset += nLen.bytesRead;
  const n = derBuffer.subarray(offset, offset + nLen.length);
  offset += nLen.length;
  offset++;
  const eLen = readDERLength(derBuffer, offset);
  offset += eLen.bytesRead;
  const e = derBuffer.subarray(offset, offset + eLen.length);

  const eBuf = sshMpint(e);
  const nBuf = sshMpint(n);
  const keyData = Buffer.concat([typeBuffer, eBuf, nBuf]);
  return `ssh-rsa ${keyData.toString('base64')}`;
}

function readDERLength(buf: Buffer, offset: number): { length: number; bytesRead: number } {
  const first = buf[offset];
  if (first < 0x80) return { length: first, bytesRead: 1 };
  const numBytes = first & 0x7f;
  let length = 0;
  for (let i = 0; i < numBytes; i++) {
    length = (length << 8) | buf[offset + 1 + i];
  }
  return { length, bytesRead: 1 + numBytes };
}

function sshMpint(buf: Buffer): Buffer {
  let start = 0;
  while (start < buf.length - 1 && buf[start] === 0) start++;
  let data = buf.subarray(start);
  if (data[0] & 0x80) {
    data = Buffer.concat([Buffer.from([0]), data]);
  }
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  return Buffer.concat([lenBuf, data]);
}

function uploadViaTar(client: SSHClient, localPath: string, excludes: string[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log(`[deploy] Creating tar archive from ${localPath}...`);
    const startTime = Date.now();
    let bytesSent = 0;
    let settled = false;

    const done = (err?: Error) => {
      if (settled) return;
      settled = true;
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      const mb = (bytesSent / 1024 / 1024).toFixed(1);
      if (err) {
        reject(err);
      } else {
        console.log(`[deploy] Upload complete: ${mb}MB in ${elapsed}s`);
        resolve();
      }
    };

    // Create tar archive locally, pipe to remote via SSH
    const tarArgs = [
      'czf', '-',
      ...excludes.flatMap((e) => ['--exclude', e]),
      '-C', localPath,
      '.',
    ];
    const tarProcess = spawn('tar', tarArgs);

    client.exec('tar xzf - -C /app', (err, stream) => {
      if (err) return done(err);

      // Use 'exit' instead of 'close' — more reliable for SSH channels
      stream.on('exit', (code: number) => {
        if (code !== 0) done(new Error(`Remote tar extraction failed with code ${code}`));
        else done();
      });

      stream.on('error', (e: Error) => done(e));

      tarProcess.stdout.on('data', (chunk: Buffer) => {
        bytesSent += chunk.length;
      });

      // Don't use pipe — manually write and end to control flow
      tarProcess.stdout.on('data', (chunk: Buffer) => {
        stream.write(chunk);
      });

      tarProcess.stdout.on('end', () => {
        const mb = (bytesSent / 1024 / 1024).toFixed(1);
        console.log(`[deploy] Tar complete (${mb}MB), sending to VM...`);
        stream.end();
      });

      tarProcess.stderr.on('data', (d: Buffer) => console.error('tar stderr:', d.toString()));
      tarProcess.on('error', (e: Error) => done(e));
    });
  });
}

function sshExec(
  client: SSHClient,
  command: string,
  timeoutMs: number = 300000
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve, reject) => {
    client.exec(command, (err, stream) => {
      if (err) return reject(err);
      let stdout = '';
      let stderr = '';
      let settled = false;

      const finish = (code: number) => {
        if (settled) return;
        settled = true;
        resolve({ stdout, stderr, code });
      };

      stream.on('data', (data: Buffer) => { stdout += data.toString(); });
      stream.stderr.on('data', (data: Buffer) => { stderr += data.toString(); });
      stream.on('exit', (code: number) => finish(code));
      stream.on('close', () => finish(0));

      // Timeout guard for background commands that may not close cleanly
      setTimeout(() => {
        if (!settled) {
          console.log(`[deploy] Command timed out after ${timeoutMs / 1000}s, proceeding...`);
          finish(0);
        }
      }, timeoutMs);
    });
  });
}

function waitForSSH(host: string, privateKey: string, timeoutMs: number = 120000): Promise<SSHClient> {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    let attempts = 0;

    function attempt() {
      if (Date.now() - startTime > timeoutMs) {
        return reject(new Error(`SSH connection timed out after ${timeoutMs / 1000}s`));
      }

      attempts++;
      const client = new SSHClient();

      client.on('ready', () => resolve(client));
      client.on('error', () => {
        client.destroy();
        const delay = Math.min(5000 * attempts, 20000);
        setTimeout(attempt, delay);
      });

      client.connect({
        host,
        port: 22,
        username: 'infraweav',
        privateKey,
        readyTimeout: 10000,
      });
    }

    attempt();
  });
}

/**
 * Build Next.js locally with standalone output, return the path to upload.
 */
function buildNextjsLocally(localPath: string): string {
  console.log('[deploy] Building Next.js app locally with standalone output...');

  // Ensure next.config has standalone output
  const configFiles = ['next.config.ts', 'next.config.mjs', 'next.config.js'];
  let configFile = configFiles.find((f) => existsSync(join(localPath, f)));

  if (configFile) {
    const configPath = join(localPath, configFile);
    let content = readFileSync(configPath, 'utf-8');
    if (!content.includes('output')) {
      // Inject output: 'standalone' into the config
      content = content.replace(
        /const\s+nextConfig\s*:\s*NextConfig\s*=\s*\{/,
        `const nextConfig: NextConfig = {\n  output: 'standalone',`
      );
      // Also handle JS configs without type annotation
      content = content.replace(
        /const\s+nextConfig\s*=\s*\{/,
        `const nextConfig = {\n  output: 'standalone',`
      );
      writeFileSync(configPath, content);
      console.log(`[deploy] Injected output: 'standalone' into ${configFile}`);
    }
  }

  // Run the build
  execSync('npm run build', { cwd: localPath, stdio: 'pipe', timeout: 120000 });
  console.log('[deploy] Next.js build complete');

  // The standalone output is at .next/standalone
  const standalonePath = join(localPath, '.next', 'standalone');
  if (!existsSync(standalonePath)) {
    throw new Error('Next.js standalone build output not found. Make sure output: "standalone" is in next.config.');
  }

  // Copy static assets and public into standalone
  const staticSrc = join(localPath, '.next', 'static');
  const publicSrc = join(localPath, 'public');
  if (existsSync(staticSrc)) {
    execSync(`mkdir -p "${join(standalonePath, '.next', 'static')}" && cp -r "${staticSrc}/." "${join(standalonePath, '.next', 'static')}"`, { stdio: 'pipe' });
  }
  if (existsSync(publicSrc)) {
    execSync(`mkdir -p "${join(standalonePath, 'public')}" && cp -r "${publicSrc}/." "${join(standalonePath, 'public')}"`, { stdio: 'pipe' });
  }

  return standalonePath;
}

export async function deploy(input: DeployInput, actor: string): Promise<DeployResult> {
  if (!input.gitRepoUrl && !input.localPath) {
    throw new Error('Either gitRepoUrl or localPath is required');
  }

  const conn = await getConnectionWithCredentials(input.connectionId);
  const suffix = nanoid(6).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 4);
  const vmName = `${input.appName}-${suffix}`;
  const zone = input.zone || 'us-central1-a';
  const machineType = input.machineType || 'e2-small';
  const port = input.port || 3000;
  const branch = input.branch || 'main';
  const envVars = input.envVars || {};
  const isLocal = !!input.localPath;

  // Detect project type early for local deploys
  let detection: ProjectDetection | null = null;
  let uploadPath = input.localPath;

  if (isLocal) {
    detection = detectProjectType(input.localPath!);
    console.log(`[deploy] Detected project type: ${detection.type}`);
  }

  // Step 1: Log start
  await logActivity({
    connectionId: conn.id,
    action: 'deploy.started',
    actor,
    status: 'in_progress',
    message: `Deploying ${input.appName} (${detection?.type || 'detecting...'}) from ${isLocal ? 'local files' : input.gitRepoUrl}`,
    metadata: { gitRepoUrl: input.gitRepoUrl, localPath: input.localPath, branch },
  });

  try {
    // Step 2: Check billing
    const billing = await getBillingInfo(conn.credentialsJson, conn.projectId);
    if (billing.billingEnabled === false) {
      throw new Error('Billing is not enabled on this GCP project. Cannot provision resources.');
    }

    // Step 3: Build locally if needed (while VM is being created)
    if (detection?.localBuild && isLocal) {
      await logActivity({
        connectionId: conn.id,
        action: 'deploy.building_locally',
        actor,
        status: 'in_progress',
        message: `Building ${detection.type} app locally...`,
      });

      if (detection.type === 'nextjs') {
        uploadPath = buildNextjsLocally(input.localPath!);
      }
    }

    // Step 4: Generate SSH keypair
    const { publicKey: sshPubPEM, privateKey: sshPrivKey } = generateRSAKeyPair();
    const sshPubSSH = pemToSSH(sshPubPEM);

    // Step 5: Create VM
    await logActivity({
      connectionId: conn.id,
      action: 'deploy.vm_creating',
      actor,
      status: 'in_progress',
      message: `Creating VM "${vmName}" (${machineType}) in ${zone}`,
    });

    const instance = await gcpCompute.createInstance(conn.credentialsJson, conn.projectId, {
      name: vmName,
      machineType,
      zone,
      imageFamily: 'ubuntu-2204-lts',
      imageProject: 'ubuntu-os-cloud',
      diskSizeGb: 20,
      tags: ['http-server', 'https-server'],
      sshPublicKey: sshPubSSH,
    });

    const externalIp = instance.externalIp;
    if (!externalIp) {
      throw new Error('VM created but no external IP assigned');
    }

    // Store resource in DB
    const resourceId = nanoid();
    const now = new Date();
    const region = zone.replace(/-[a-z]$/, '');
    await db.insert(schema.resources).values({
      id: resourceId,
      connectionId: conn.id,
      providerResourceId: vmName,
      type: 'vm',
      name: vmName,
      status: 'running',
      region,
      zone,
      machineType,
      metadata: JSON.stringify({
        externalIp,
        internalIp: instance.internalIp,
        diskSizeGb: 20,
        imageFamily: 'ubuntu-2204-lts',
        deployedApp: input.appName,
        gitRepoUrl: input.gitRepoUrl,
      }),
      createdAt: now,
      updatedAt: now,
    });

    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.vm_created',
      actor,
      status: 'success',
      message: `VM "${vmName}" created with IP ${externalIp}`,
    });

    // Step 6: Wait for SSH
    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.vm_waiting',
      actor,
      status: 'in_progress',
      message: 'Waiting for VM to be SSH-ready...',
    });

    const sshClient = await waitForSSH(externalIp, sshPrivKey, 180000);

    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.vm_ready',
      actor,
      status: 'success',
      message: 'VM is SSH-ready',
    });

    // Step 7: Wait for cloud-init to finish (it holds apt locks and leaves partial state)
    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.vm_provisioning',
      actor,
      status: 'in_progress',
      message: 'Waiting for cloud-init to finish...',
    });

    for (let i = 0; i < 120; i++) {
      const { code } = await sshExec(sshClient, 'test -f /var/lib/cloud/instance/boot-finished');
      if (code === 0) break;
      if (i > 0 && i % 6 === 0) console.log(`[deploy] Waiting for cloud-init... (${i * 5}s)`);
      await new Promise((r) => setTimeout(r, 5000));
    }

    // Step 8: Install only what's needed on the VM
    const vmDeps = detection?.vmDeps || 'node-and-docker';
    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.vm_installing',
      actor,
      status: 'in_progress',
      message: `Installing VM dependencies (${vmDeps})...`,
    });

    const installCmd = getInstallCommands(vmDeps);
    const installResult = await sshExec(sshClient, installCmd);
    if (installResult.code !== 0) {
      throw new Error(`Failed to install dependencies: ${installResult.stderr}`);
    }
    console.log('[deploy] VM dependencies installed');

    // Step 9: Upload code or clone repo
    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.app_deploying',
      actor,
      status: 'in_progress',
      message: isLocal
        ? `Uploading ${detection?.localBuild ? 'build output' : 'local files'} and deploying ${input.appName}...`
        : `Cloning and deploying ${input.appName}...`,
    });

    let projectType = detection?.type || 'unknown';

    if (isLocal) {
      if (detection?.localBuild) {
        await uploadViaTar(sshClient, uploadPath!, []);
      } else {
        await uploadViaTar(sshClient, input.localPath!, [
          'node_modules', '.git', '.next', 'dist', '.env',
        ]);
      }
    } else {
      console.log(`[deploy] Cloning ${input.gitRepoUrl} (branch: ${branch})...`);
      const cloneResult = await sshExec(
        sshClient,
        `git clone --branch ${branch} --depth 1 ${input.gitRepoUrl} /app`
      );
      if (cloneResult.code !== 0) {
        throw new Error(`Failed to clone repo: ${cloneResult.stderr}`);
      }
      console.log('[deploy] Repo cloned');
      const lsResult = await sshExec(sshClient, 'ls /app');
      const files = lsResult.stdout.split('\n').map((f) => f.trim()).filter(Boolean);
      projectType = detectFromFileList(files);
    }

    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.code_uploaded',
      actor,
      status: 'success',
      message: isLocal
        ? `Code uploaded to VM`
        : `Repo cloned on VM`,
    });

    // Step 10: Run deploy commands
    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.app_starting',
      actor,
      status: 'in_progress',
      message: `Starting ${projectType} app on port ${port}...`,
    });

    const deployInfo = buildDeployCommands(projectType, port, envVars);
    for (let i = 0; i < deployInfo.commands.length; i++) {
      const cmd = deployInfo.commands[i];
      const isLastCmd = i === deployInfo.commands.length - 1;
      console.log(`[deploy] Running: ${cmd.substring(0, 100)}${cmd.length > 100 ? '...' : ''}`);
      // Use short timeout for the last command (app start) since it backgrounds
      const timeout = isLastCmd ? 10000 : 300000;
      const result = await sshExec(sshClient, cmd, timeout);
      if (result.code !== 0 && !cmd.includes('2>/dev/null')) {
        console.error(`[deploy] Command failed: ${cmd}\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
      }
    }

    sshClient.end();
    console.log('[deploy] SSH session closed');

    // Step 11: Ensure firewall rule for the port
    console.log(`[deploy] Ensuring firewall rule for port ${port}...`);
    try {
      await ensureFirewallRule(conn.credentialsJson, conn.projectId, port);
      console.log('[deploy] Firewall rule ready');
    } catch (err: any) {
      console.error('[deploy] Warning: Could not create firewall rule:', err.message);
    }

    // Step 12: Health check
    const url = `http://${externalIp}:${port}`;
    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.health_check',
      actor,
      status: 'in_progress',
      message: `Running health check on ${url}...`,
    });

    let healthy = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (res.ok || res.status < 500) {
          healthy = true;
          break;
        }
        console.log(`[deploy] Health check attempt ${i + 1}: status ${res.status}`);
      } catch {
        if (i % 3 === 0) console.log(`[deploy] Health check attempt ${i + 1}: not ready yet`);
      }
      await new Promise((r) => setTimeout(r, 3000));
    }

    const status = healthy ? 'deployed' : 'deployed_unhealthy';

    await logActivity({
      connectionId: conn.id,
      resourceId,
      action: 'deploy.completed',
      actor,
      status: healthy ? 'success' : 'failed',
      message: healthy
        ? `Deployed ${input.appName} at ${url}`
        : `VM deployed but app health check failed. Check ${url} manually.`,
      metadata: { url, vmName, externalIp, deployType: deployInfo.type },
    });

    return { url, vmName, externalIp, resourceId, status };
  } catch (error: any) {
    await logActivity({
      connectionId: conn.id,
      action: 'deploy.failed',
      actor,
      status: 'failed',
      message: `Deploy failed: ${error.message}`,
    });
    throw error;
  }
}

async function ensureFirewallRule(
  serviceAccountJson: string,
  projectId: string,
  port: number
): Promise<void> {
  const compute = await import('@google-cloud/compute');
  const { createGCPAuth } = await import('./gcp/auth.js');

  const firewallClient = new compute.FirewallsClient({
    auth: createGCPAuth(serviceAccountJson),
    projectId,
  });
  const globalOpsClient = new compute.GlobalOperationsClient({
    auth: createGCPAuth(serviceAccountJson),
    projectId,
  });

  const ruleName = `allow-port-${port}`;

  try {
    await firewallClient.get({ project: projectId, firewall: ruleName });
  } catch {
    const [response] = await firewallClient.insert({
      project: projectId,
      firewallResource: {
        name: ruleName,
        direction: 'INGRESS',
        priority: 1000,
        targetTags: ['http-server'],
        allowed: [{ IPProtocol: 'tcp', ports: [String(port)] }],
        sourceRanges: ['0.0.0.0/0'],
      },
    });
    const opName = response.latestResponse?.name || response.name;
    if (opName) {
      let done = false;
      for (let i = 0; i < 20 && !done; i++) {
        const [op] = await globalOpsClient.get({ project: projectId, operation: String(opName) });
        if (op.status === 'DONE') done = true;
        else await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }
}
