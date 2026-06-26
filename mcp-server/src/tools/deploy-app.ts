import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerDeployApp(server: McpServer) {
  server.tool(
    'deploy_app',
    'Deploy an application to a GCP VM. Supports two modes: (1) From a git repo URL - clones on the VM, or (2) From a local directory path - uploads files via tar+SSH. Provisions a VM, detects project type (Dockerfile/Node.js/Python), builds, starts the app, and returns the deployment URL. This operation takes 2-5 minutes.',
    {
      connectionId: z.string().describe('The connection ID to deploy under'),
      appName: z.string().describe('A name for this deployment (used as VM name prefix)'),
      gitRepoUrl: z.string().optional().describe('Git repository URL to clone and deploy. Use this OR localPath.'),
      localPath: z.string().optional().describe('Absolute path to a local project directory to upload and deploy. Use this OR gitRepoUrl. Files are uploaded via tar+SSH (node_modules, .git, dist, .next are excluded).'),
      branch: z.string().default('main').describe('Git branch to deploy (only used with gitRepoUrl)'),
      port: z.number().default(3000).describe('Port the app listens on'),
      envVars: z.record(z.string()).optional().describe('Environment variables to set'),
      machineType: z.string().default('e2-small').describe('VM machine type'),
      zone: z.string().default('us-central1-a').describe('GCP zone'),
    },
    async (params) => {
      if (!params.gitRepoUrl && !params.localPath) {
        return {
          content: [{
            type: 'text' as const,
            text: 'Error: Either gitRepoUrl or localPath is required.',
          }],
        };
      }

      try {
        const result = await apiFetch<any>('/deploy', {
          method: 'POST',
          body: JSON.stringify(params),
        });

        // Fetch activity logs for this deployment to show the full timeline
        const activity = await apiFetch<any[]>('/activity?limit=15');
        const deployLogs = activity
          .filter((a: any) => a.action.startsWith('deploy.'))
          .reverse()
          .map((a: any) => `  ${a.status === 'success' ? '✓' : a.status === 'failed' ? '✗' : '⟳'} ${a.message}`)
          .join('\n');

        return {
          content: [
            {
              type: 'text' as const,
              text: [
                `Deployment complete!`,
                ``,
                `URL: ${result.url}`,
                `VM: ${result.vmName}`,
                `IP: ${result.externalIp}`,
                `Status: ${result.status}`,
                ``,
                `Deploy timeline:`,
                deployLogs,
              ].join('\n'),
            },
          ],
        };
      } catch (err: any) {
        // On failure, fetch activity logs to show what happened
        let timeline = '';
        try {
          const activity = await apiFetch<any[]>('/activity?limit=15');
          timeline = activity
            .filter((a: any) => a.action.startsWith('deploy.'))
            .reverse()
            .map((a: any) => `  ${a.status === 'success' ? '✓' : a.status === 'failed' ? '✗' : '⟳'} ${a.message}`)
            .join('\n');
        } catch {}

        return {
          content: [{
            type: 'text' as const,
            text: `Deploy failed: ${err.message}\n\nDeploy timeline:\n${timeline || '  No logs available'}`,
          }],
        };
      }
    }
  );
}
