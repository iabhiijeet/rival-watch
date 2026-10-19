# RivalWatch

An autonomous competitor-intelligence workspace with a Next.js App Router frontend. The API includes
Prisma/PostgreSQL persistence, Context.dev integration, typed LangGraph workflows, model failover,
history chat, live event traces, and a credit-free demo mode. The web app includes onboarding,
a company-scoped dashboard, change diffs, competitor battlecards, streaming chat, and demo controls.

## Run locally

Use Node.js 24 and npm 11. The repository uses native npm workspaces; Corepack is not required.
Run commands from the repository root. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```sh
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm run db:setup
npm run dev
```

The defaults enable `MOCK_CONTEXT=true`, `MOCK_LLM=true`, and `DEMO_MODE=true`. Run `npm run db:setup`
(or `npm run db:migrate`) explicitly after changing the schema; starting the API no longer generates or
applies migrations. Restricted Windows profiles that cannot answer `os.userInfo()` use an explicit
`tsc` + Node watch fallback. On first startup, demo mode atomically seeds four competitors, their
pricing/changelog/careers pages, four days of snapshots, changes, and battlecards. Existing demo
history is preserved, so subsequent starts skip the transaction. No provider keys are needed.

- Web: <http://localhost:3000>
- API: <http://localhost:4000/health>
- Events: <http://localhost:4000/events>

In another terminal, run `npm run smoke:api` to exercise health, demo analysis, onboarding, history chat,
usage, and SSE against the running mock API.

`package-lock.json` is project input; use `npm ci` for repeat installs. CI uses the same lockfile.
No pnpm installation is needed. The API and web app use the shared schemas to validate transport data
at both boundaries.

## Use the web app

1. Open `/onboarding`, enter any HTTPS company URL in mock mode, and click **Discover competitors**.
2. Remove unwanted suggestions and click **Start tracking**. Discovery alone creates no monitored pages.
3. Open the dashboard. The company selector keeps watchlists and demo simulations scoped to that company.
4. Expand **Demo controls**, then click **Simulate competitor price cut**. The real analysis graph
   classifies the changed fixture, researches it using mock Context.dev, and creates a recommendation.
5. Open **Agent feed**, **Changes**, and **Battlecards**. Events update the query cache automatically;
   a 15-second refresh also catches updates when SSE is reconnecting.
6. Ask a question in the dashboard chat panel. `POST /chat` streams SSE frames when requested by the
   client; its JSON response remains available to existing API callers.

**Seed demo history** is idempotent and preserves existing data. To see that history, select
**RivalWatch Demo** in the company selector. The theme button toggles dark mode. Every data view
includes loading, empty, and retryable error states; keyboard navigation and reduced-motion
preferences are supported.

See [the three-minute demo script](docs/demo-script.md).

## Verify locally

```sh
npm run db:generate
npm run db:migrate
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` runs the PostgreSQL backend workflow only when `TEST_DATABASE_URL` points at a database
whose name contains `test`; the test resets its `public` schema before running.

With `npm run dev` running in mock mode in another terminal:

```sh
npm run smoke:api
npx playwright install chromium
npm run smoke:web
```

The API smoke opens a real SSE reader before simulating a change. The browser smoke exercises
discovery and confirmation, simulation, feed, diff, screenshot, battlecards, streamed chat, dark mode,
and mobile overflow, and saves screenshots under ignored `.cache/qa/`.

## Try the workflows

Keep the event stream open in one terminal:

```sh
curl -N http://localhost:4000/events
```

Run these in another terminal (use `curl.exe` in Windows PowerShell):

```sh
curl -X POST http://localhost:4000/demo/simulate-change \
  -H 'Content-Type: application/json' -d '{}'

curl http://localhost:4000/agent-runs/REPLACE_WITH_RETURNED_RUN_ID
curl http://localhost:4000/changes
curl http://localhost:4000/battlecards
curl http://localhost:4000/usage

curl -X POST http://localhost:4000/onboarding/start \
  -H 'Content-Type: application/json' -d '{"websiteUrl":"https://acme.example"}'

curl -X POST http://localhost:4000/chat \
  -H 'Content-Type: application/json' -d '{"message":"What has Orbitly changed this month?"}'
```

Checks, onboarding, and simulations return **202** with `{ data: { id, status, ... } }`. Poll
`GET /agent-runs/:id` until `completed` or `failed`. Chat returns `{ runId, answer }`. Demo simulation
changes a stored mock page, then invokes the same analysis graph used by manual checks and webhooks.

```mermaid
flowchart LR
  URL[Company URL] --> Onboard[Brand → discover competitors → map and capture]
  Onboard --> DB[(PostgreSQL)]
  Trigger[Manual check / webhook / demo] --> Analyze[Fetch → diff → classify]
  Analyze -->|significant| Strategy[Research → strategize → notify]
  Analyze -->|noise or minor| Record[Record]
  Strategy --> DB
  Record --> DB
  DB --> Chat[History chat]
  Onboard & Analyze & Strategy & Record & Chat --> Events[Persisted events → SSE]
```

## API

| Method             | Path                           | Behavior                                                     |
| ------------------ | ------------------------------ | ------------------------------------------------------------ |
| GET                | `/health`                      | Process liveness                                             |
| GET                | `/companies`                   | Discover company IDs                                         |
| POST               | `/onboarding/start`            | Queue onboarding from `{ websiteUrl }`                       |
| GET, POST          | `/competitors`                 | List or create competitors                                   |
| GET, PATCH, DELETE | `/competitors/:id`             | Read, update, delete                                         |
| GET, POST          | `/tracked-pages`               | List or create tracked pages                                 |
| GET, PATCH, DELETE | `/tracked-pages/:id`           | Read, enable/disable, delete                                 |
| GET                | `/tracked-pages/:id/snapshots` | Immutable page history                                       |
| POST               | `/changes/check-now`           | Queue a fresh check with `{ pageId }`                        |
| POST               | `/webhooks/context`            | Verify and durably enqueue a monitor event                   |
| GET                | `/changes`                     | Filter by competitor, classification, and ISO `since`        |
| GET                | `/battlecards`                 | Latest strategy per competitor                               |
| POST               | `/chat`                        | `{ message, competitorId?, since? }`; query stored evidence  |
| GET                | `/agent-runs/:id`              | Run status, result, and safe error                           |
| GET                | `/events`                      | SSE; optional `runId` filter and `Last-Event-ID` resume      |
| GET                | `/usage`                       | Total reported credits, unknown-credit calls, last 100 calls |
| POST               | `/demo/simulate-change`        | `{ pageId?, content? }`; requires demo mode                  |

`POST /onboarding/start` also accepts `discoverOnly: true`; use the returned run's suggestions with
`POST /onboarding/confirm` (`{ runId, websiteUrls }`) to start tracking a selected subset.
`POST /demo/seed-history` accepts `{}` and preserves existing demo data. `POST /chat` with
`Accept: text/event-stream` returns validated `reset`, `delta`, `done`, or `error` frames.

Lists accept `limit` (1–100) and `offset`. Competitor creation requires `companyId`, `name`, and
`websiteUrl`; pages require `competitorId` and `url`, with optional `kind`, `enabled`, and
`createMonitor`. Bodies, route parameters, and query values are validated with shared Zod schemas.
Webhooks additionally validate the original raw bytes and the documented event envelope.

## Configuration

Copy the app-level `.env.example` files; real `.env` files, local databases, generated clients,
screenshots, logs, and dependency stores are ignored by Git.

| Variable                                    | Purpose / default                                              |
| ------------------------------------------- | -------------------------------------------------------------- |
| `MOCK_CONTEXT`, `MOCK_LLM`, `DEMO_MODE`     | All `true` locally; demo mode requires both mocks              |
| `LLM_PROVIDER`                              | `mistral` or `nvidia`; default `mistral`                       |
| `MISTRAL_MODEL`, `NVIDIA_MODEL`             | Provider model identifiers, configurable independently         |
| `MISTRAL_API_KEY`, `NVIDIA_API_KEY`         | Both required with `MOCK_LLM=false` to support failover        |
| `LLM_MAX_ATTEMPTS`, `LLM_RETRY_BASE_MS`     | 3 attempts per provider; 250 ms exponential base               |
| `LLM_TIMEOUT_MS`                            | 30,000 ms per model invocation                                 |
| `NVIDIA_BASE_URL`                           | `https://integrate.api.nvidia.com/v1`                          |
| `CONTEXT_DEV_API_KEY`                       | Official SDK key; required with `MOCK_CONTEXT=false`           |
| `CONTEXT_WEBHOOK_URL`                       | HTTPS callback base for live monitor creation                  |
| `CONTEXT_WEBHOOK_SECRET`                    | Optional signing secret for externally provisioned monitors    |
| `SCRAPE_CACHE_TTL_MS`                       | 300,000 ms; manual and webhook checks bypass cache             |
| `API_PUBLIC_URL`                            | `http://localhost:4000`; public screenshot/callback base       |
| `SLACK_WEBHOOK_URL`                         | Optional Slack incoming webhook; unset means skip notification |
| `DATABASE_URL`                              | PostgreSQL URL, e.g. Neon with `sslmode=require`               |
| `LIVE_DATABASE_URL`                         | Optional separate PostgreSQL database for `verify:context`     |
| `HOST`, `PORT`, `CORS_ORIGINS`, `LOG_LEVEL` | API listener, exact CORS origins, Pino level                   |
| `NEXT_PUBLIC_API_URL`                       | Web-only public API base, inlined at build time                |

For live operation, set `DEMO_MODE=false` and disable the relevant mocks, then configure credentials.
Keep `MOCK_LLM=true` if only Context.dev credentials are available: web data is live, while
classification and strategy remain deterministic demo reasoning. With `MOCK_LLM=false`, both
Mistral and NVIDIA keys are required for provider failover. Set `DATABASE_URL` to a separate
PostgreSQL database to keep real observations apart from fixture history, then run
`npm run db:migrate` and restart.
Live monitors are created during onboarding only when a callback URL is configured, or explicitly
with `createMonitor: true` when adding a page. Page IDs are appended to callbacks so per-monitor
signing secrets can be selected **before** parsing JSON. Pausing/deleting tracked pages also
pauses/deletes their remote monitors. Provider keys and monitor secrets never appear in API DTOs.

Context.dev SDK retries are disabled to keep usage bounded. Its actual header/metadata credit amount
is recorded per call; unavailable amounts remain `null`, not an invented estimate. Mock calls and
local cache hits cost zero. Screenshots returned as image data URLs are stored locally and served
under `/screenshots`; mock images are clearly marked fixtures.

For a bounded live integration check, configure `CONTEXT_DEV_API_KEY` and a separate
`LIVE_DATABASE_URL` in ignored `apps/api/.env`, then run `npm run verify:context`. It captures
Linear's pricing page through the worker and emits the normal agent trace, persists a snapshot, and
records reported credits. This command always uses live Context.dev, mock reasoning, and that
separate PostgreSQL database; it may consume provider
credits. No monitor is created. Network-denied environments report a transport code such as
`EACCES`; that does not establish whether the key is valid. No live-provider success is claimed here.

## Expose the monitor webhook locally

Keep the web app connected to `http://localhost:4000`; only the webhook needs a public URL.
After installing and authenticating the [ngrok agent](https://ngrok.com/use-cases/share-localhost):

```sh
ngrok config add-authtoken YOUR_NGROK_TOKEN
ngrok http 4000
```

Or install `cloudflared` and start a [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/):

```sh
cloudflared tunnel --url http://localhost:4000
```

Set `CONTEXT_WEBHOOK_URL=https://YOUR_TUNNEL_HOST/webhooks/context` and
`API_PUBLIC_URL=https://YOUR_TUNNEL_HOST` in the API environment, restart, then confirm onboarding
or add a tracked page with `createMonitor: true`. RivalWatch appends the page ID to the callback and
persists each monitor's signing secret. Changing a tunnel hostname requires recreating existing
monitors. Cloudflare Quick Tunnels do not support SSE, so keep `/events` on the local API URL.
These are development tunnel instructions; the API has no user authentication and should remain
behind an access-controlled gateway for shared deployments.

## Scripts and layout

| Command                                                        | Purpose                                                           |
| -------------------------------------------------------------- | ----------------------------------------------------------------- |
| `npm run dev`                                                  | Build shared contracts and watch both servers plus shared sources |
| `npm run build`                                                | Generate Prisma Client and build packages in dependency order     |
| `npm run lint`, `npm run lint:fix`                             | ESLint 9 flat config, Next rules, import ordering                 |
| `npm run format`, `npm run format:check`                       | Shared Prettier formatting                                        |
| `npm run typecheck`                                            | Strict app, shared, Prisma tooling, and script checks             |
| `npm test`, `npm run test:watch`                               | Vitest unit and optional PostgreSQL integration tests             |
| `npm run db:setup`                                             | Generate the client and apply migrations (run explicitly)         |
| `npm run db:generate`, `npm run db:migrate`, `npm run db:seed` | Client, committed migrations, idempotent demo seed                |
| `npm run smoke:api`                                            | HTTP and live SSE smoke test against the running mock API         |

`npm run smoke:web` runs the browser workflow. `npm run verify:context` performs the bounded live
capture described above. The API's compiled tooling also keeps seed/smoke commands usable in
restricted Windows profiles.

`apps/web/src/app` contains thin routes; `src/components/{layout,competitors,changes,agent-feed,chat,ui}`
contains feature components and shadcn/ui primitives. `src/hooks` owns query, SSE, chat, and onboarding
state. `src/lib` owns the schema-validating API client and view transformations. The company selector
persists only a local company ID, never credentials. Lists currently display up to 100 records.
`apps/api/src/{routes,controllers,services,repositories,integrations,agents,llm,config,middleware,utils,types}`
contains the layered backend. `packages/shared/src` owns browser-safe schemas and inferred transport
types. Prisma schema, migration, and seed entry point live in `apps/api/prisma`.

For production, run `npm run build`, apply `npm run db:migrate`, then start each app with
`npm run start --workspace @rivalwatch/api` and `npm run start --workspace @rivalwatch/web` in separate processes.
Run one API worker per database: startup recovery requeues in-flight runs, so concurrent workers
would reset each other's jobs. Shutdown stops accepting work, closes SSE clients, drains the worker,
and disconnects Prisma, with a ten-second process deadline.

## Conventions

- Kebab-case files, PascalCase components/types/classes, camelCase functions.
- Routes → controllers → services → repositories/integrations; agents orchestrate those services.
- Strict TypeScript, `unknown` at external boundaries, Zod validation, and inferred shared types.
- Use `.js` relative imports in API/shared ESM. Web `@/*` resolves to `src`; `@shared/*` is a source
  alias for bundlers. API runtime imports use `@rivalwatch/shared` workspace exports.
- Expected HTTP failures use `AppError`; logs are structured and omit request bodies and URLs.
- Tests are colocated as `*.test.ts`; non-trivial logic has unit or workflow integration coverage.
- Husky/lint-staged enforce lint/format on commit; commitlint expects Conventional Commits.
  Initialize Git if needed and run `npm exec --no -- husky` to activate hooks.

See [architecture and graph diagrams](docs/architecture.md), the
[official Context.dev SDK guide](https://docs.context.dev/sdks/typescript), and
[webhook verification reference](https://docs.context.dev/webhooks).
