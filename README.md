# InfraWeav

A unified multi-cloud infrastructure control plane. Connect AWS, GCP, or Azure and manage VMs, databases, networks, storage, containers, serverless functions, and message queues — through a dashboard, CLI, or AI agents via MCP.

All infrastructure is provisioned declaratively via [Pulumi Automation API](https://www.pulumi.com/docs/using-pulumi/automation-api/) with a local file-based state backend. No Pulumi Cloud account required.

## Why InfraWeav?

Cloud consoles are cluttered and siloed. InfraWeav gives you one interface across all providers — whether you prefer a dashboard, a CLI, or letting your AI agent handle it.

- **One API, three interfaces** — Dashboard, CLI, and MCP server all talk to the same backend
- **Stack-per-resource isolation** — each resource gets its own Pulumi stack with independent lifecycle
- **AI-native** — MCP server lets coding agents (Claude Code, Cursor, etc.) provision infrastructure with natural language
- **Local-first** — SQLite database, local Pulumi state, no external dependencies beyond your cloud provider

## Architecture

```
┌─────────────────────┐      ┌──────────────────────┐      ┌────────────────────────────┐
│  Dashboard (:3000)  │─────▶│                      │─────▶│  Pulumi Automation API     │
│  CLI                │─────▶│  Backend API (:4000) │      │  ├─ GCP  (7 resource types) │
│  MCP Server (stdio) │─────▶│                      │      │  ├─ AWS  (7 resource types) │
└─────────────────────┘      └──────────┬───────────┘      │  └─ Azure (7 resource types)│
                                        │                  └────────────────────────────┘
                                        ▼
                                   SQLite DB
```

## Supported Resources

| Category | GCP | AWS | Azure |
|----------|-----|-----|-------|
| **VMs** | Compute Engine | EC2 | Virtual Machines |
| **Databases** | Cloud SQL | RDS | Azure SQL / CosmosDB |
| **Networking** | VPC + Firewall | VPC + Security Groups | VNet + NSG |
| **Storage** | Cloud Storage | S3 | Blob Storage |
| **Containers** | GKE / Cloud Run | ECS Fargate / EKS | AKS |
| **Serverless** | Cloud Functions v2 | Lambda + API Gateway | Azure Functions |
| **Queues** | Pub/Sub | SQS / SNS | Service Bus |

## Quick Start

### Prerequisites

- Node.js 18+
- [Pulumi CLI](https://www.pulumi.com/docs/install/) (`brew install pulumi`)
- At least one cloud provider account (GCP, AWS, or Azure)

### 1. Start the API

```bash
cd api
cp .env.example .env    # set ENCRYPTION_KEY for production
npm install
npm run dev             # http://localhost:4000
```

### 2. Start the Dashboard

```bash
cd web
npm install
npm run dev             # http://localhost:3000
```

### 3. Connect a Cloud Provider

Open http://localhost:3000/connections/new and add your credentials:

| Provider | What you need |
|----------|---------------|
| **GCP** | Service account key JSON (Editor role recommended) |
| **AWS** | IAM access key ID + secret + region |
| **Azure** | Tenant ID + client ID + client secret + subscription ID |

### 4. Generate an API Key

Go to http://localhost:3000/settings and generate a key — you'll need it for the CLI and MCP server.

## Using the CLI

```bash
cd cli && npm install

# Configure
npx tsx src/index.ts config set-url http://localhost:4000
npx tsx src/index.ts config set-key <your-api-key>

# Create resources
npx tsx src/index.ts vm create --name my-vm --connection <id>
npx tsx src/index.ts db create --name my-db --engine postgres --connection <id>
npx tsx src/index.ts storage create --name my-bucket --connection <id>
npx tsx src/index.ts container create --name my-app --image nginx --connection <id>
npx tsx src/index.ts fn deploy --name my-func --runtime nodejs20 --connection <id>
npx tsx src/index.ts queue create --name my-queue --connection <id>

# Manage
npx tsx src/index.ts resources              # list all
npx tsx src/index.ts vm stop <resource-id>
npx tsx src/index.ts vm delete <resource-id>
npx tsx src/index.ts credits                # billing info
npx tsx src/index.ts activity               # recent logs
```

## Using with AI Agents (MCP)

```bash
cd mcp-server && npm install
```

Add to Claude Code:

```bash
claude mcp add infraweav \
  -e INFRAWEAV_API_URL=http://localhost:4000 \
  -e INFRAWEAV_API_KEY=<your-api-key> \
  -- npx tsx /path/to/mcp-server/src/index.ts
```

Then ask your agent things like:

- "Create a small VM called test-server on GCP"
- "Spin up a Postgres database on AWS"
- "Deploy my Docker image to Cloud Run"
- "Set up an S3 bucket with versioning"
- "Deploy https://github.com/user/app to my GCP project"

### Available MCP Tools

| Tool | Description |
|------|-------------|
| `list_connections` | List connected cloud providers |
| `create_vm` | Provision a VM on any provider |
| `create_database` | Create managed PostgreSQL/MySQL |
| `create_network` | Create VPC/VNet with subnets and firewall rules |
| `create_storage` | Create storage bucket or blob container |
| `create_container` | Deploy container workload (GKE, Cloud Run, ECS, EKS, AKS) |
| `deploy_serverless` | Deploy function (Cloud Functions, Lambda, Azure Functions) |
| `create_queue` | Create message queue (Pub/Sub, SQS, SNS, Service Bus) |
| `deploy_app` | Full deployment: provision VM, clone repo, build, deploy |
| `resource_action` | Start, stop, restart, scale, or delete any resource |
| `list_resources` | List all managed resources |
| `check_credits` | Check billing status |
| `get_activity` | Get recent activity logs |

## API Reference

All clients hit the same REST API:

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/connections` | Connect a cloud provider |
| `GET` | `/connections` | List connections |
| `DELETE` | `/connections/:id` | Remove connection |
| `GET` | `/resources` | List resources |
| `POST` | `/resources` | Create a resource |
| `PATCH` | `/resources/:id` | Perform action (start/stop/restart/scale) |
| `DELETE` | `/resources/:id` | Delete resource + destroy Pulumi stack |
| `POST` | `/resources/:id/refresh` | Refresh state from cloud |
| `POST` | `/resources/sync` | Sync all resources |
| `GET` | `/billing/:connectionId` | Get billing info |
| `GET` | `/activity` | Activity logs |
| `POST` | `/api-keys` | Generate API key |
| `GET` | `/api-keys` | List API keys |
| `DELETE` | `/api-keys/:id` | Delete API key |
| `POST` | `/deploy` | Full deployment orchestration |

## How It Works

### Stack-per-Resource Model

Each resource gets its own Pulumi stack (`infraweav-{resourceId}`). This means:

- No blast radius between resources — one failure doesn't affect others
- Independent lifecycle management (create, update, destroy)
- Local state backend at `~/.infraweav/pulumi-state/`
- Provider credentials injected at runtime via `stack.setConfig()`

### CRUD vs Actions

- **Create/Delete** — declarative via Pulumi (`stack.up()` / `stack.destroy()`)
- **Start/Stop/Restart** — imperative via cloud SDK calls to avoid unnecessary state drift

### Deploy Flow (`deploy_app`)

End-to-end deployment from a git URL:

1. Provision a VM with startup script (installs Node.js, Docker, git)
2. Wait for SSH readiness (polling with backoff)
3. Clone the repo, detect project type (Dockerfile / package.json / requirements.txt)
4. Build and start the app
5. Open firewall rule for the app port
6. Health check and return the live URL

## Project Structure

```
infraweav/
├── api/              Hono backend — REST API, Pulumi providers, SQLite
│   └── src/providers/    Provider modules (GCP, AWS, Azure x 7 resource types)
├── web/              Next.js dashboard — dark theme, Railway-inspired UI
├── cli/              Commander.js CLI — 12 command groups
├── mcp-server/       MCP stdio server — 13 tools for AI agents
└── sample-deploy/    Example app for testing deploy flow
```

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **API** | Hono, Drizzle ORM, better-sqlite3, Pulumi Automation API, Zod |
| **IaC** | @pulumi/pulumi, @pulumi/gcp, @pulumi/aws, @pulumi/azure-native |
| **Dashboard** | Next.js (App Router), Tailwind CSS, TanStack Query, Lucide |
| **CLI** | Commander.js, chalk, ora |
| **MCP** | @modelcontextprotocol/sdk, Zod |
