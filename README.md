# RivalWatch

An autonomous competitor-intelligence workspace split into two independent projects:

- `frontend/` — the Next.js App Router web app (onboarding, company-scoped dashboard, change
  diffs, battlecards, streaming chat, alerts, insights with CSV export, scheduling, demo controls).
- `backend/` — the API server (Prisma/PostgreSQL persistence, Context.dev integration, typed
  LangGraph workflows, model failover, history chat, live event traces, alert rules, automatic check
  schedules, insight aggregation, credit-free demo mode).

Each project is a standalone npm package with its own `package.json`, lockfile, `node_modules`,
TypeScript config, and test runner. They no longer share an npm workspace. The browser-safe Zod
schemas are duplicated into `frontend/src/shared` and `backend/src/shared` so neither project
depends on the other; keep the two copies in sync when you change a contract.

The repository root only carries the README, `docs/`, and `.gitignore`; each project owns its own
lint and format config.

## Run locally

Use Node.js 24 and npm 11. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. Run commands
from the repository root with `npm --prefix`, or from inside the `frontend/` or `backend/` folder.

```sh
npm --prefix backend install
npm --prefix frontend install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
npm --prefix backend run db:setup
```

Then start each project in its own terminal:

```sh
npm --prefix backend run dev
npm --prefix frontend run dev
```

`backend/.env.example` starts in mock/demo mode with `MOCK_CONTEXT=true`, `MOCK_LLM=true`, and
`DEMO_MODE=true`. For live local use, set all three to `false` in the ignored `backend/.env` and
provide the provider keys described in [Configuration](#configuration). Run
`npm --prefix backend run db:generate` after installing or changing `schema.prisma` (the generated
client is git-ignored), and `npm --prefix backend run db:setup` (or `db:migrate`) explicitly after
changing the schema. `npm run dev` no longer generates the client or applies migrations; `build`,
`typecheck`, and `test` still generate it so those checks work from a clean install. Restricted
Windows profiles that cannot answer `os.userInfo()` use an explicit `tsc` + Node watch fallback.

The public Shark Tank India CSV is imported automatically on first startup when its table is empty;
you can also run `npm --prefix backend run db:import-shark-tank` explicitly. See
[Shark Tank India dataset](#shark-tank-india-dataset) for provenance. In demo mode, first startup
atomically seeds four competitors, their pricing/changelog/careers pages, four days of snapshots,
changes, and battlecards, plus a default alert rule and a daily check schedule per page. Existing
demo history is preserved, so subsequent starts skip the transaction. No provider keys are needed in
demo mode. Production always defaults the three flags to `false` and refuses to start with mock or
demo flags enabled. Use `npm --prefix backend run db:clear-demo` to remove the synthetic
`RivalWatch Demo` workspace and its related rows from a live database.

- Web: <http://localhost:3000>
- API: <http://localhost:4000/health>
- Events: <http://localhost:4000/events>

In another terminal, run `npm --prefix backend run smoke` to exercise health, demo analysis,
onboarding, history chat, usage, and SSE against the running mock API.

Each project has its own `package-lock.json`; use `npm ci` inside the matching folder for repeat
installs. The API and web app use their local copies of the shared schemas to validate transport data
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
7. Open **Alerts** to add rules (severity, competitor, optional keyword), read the in-app inbox, and
   mark alerts read. The unread badge in the header updates via the shared query cache.
8. Open **Insights** for change volume, severity mix, and the most active competitors; use **Export
   CSV** to download the currently loaded change history.
9. On a competitor's tracked-page list, set **Auto-check** to hourly, 6-hourly, 12-hourly, daily, or
   off. The backend scheduler enqueues real analysis runs for due pages.
10. Open **Shark Tank** to browse all 702 pitched startups by industry and auto-classified idea
    tags, with pagination, search, season, deal filters, and clickable category chips. Guests can open
    startup details for on-show terms only. Create an account or sign in to unlock **Research current
    status** for sourced valuation/status evidence, **Find competitors** for two to three sourced
    live alternatives, company profiles, and the full RivalWatch workspace. Research actions cache
    for seven days.

**Seed demo history** is idempotent and preserves existing data. To see that history, select
**RivalWatch Demo** in the company selector. The theme button toggles dark mode. Every data view
includes loading, empty, and retryable error states; keyboard navigation and reduced-motion
preferences are supported.

See [the three-minute demo script](docs/demo-script.md).

## Verify locally

```sh
npm --prefix backend run db:generate
npm --prefix backend run db:migrate
npm --prefix backend run typecheck
npm --prefix frontend run typecheck
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix backend test
npm --prefix frontend test
npm --prefix backend run build
npm --prefix frontend run build
```

`npm --prefix backend test` runs the PostgreSQL backend workflow only when `TEST_DATABASE_URL` is set
to a PostgreSQL database different from `DATABASE_URL`; the test resets its `public` schema before
running.

With `npm --prefix backend run dev` and `npm --prefix frontend run dev` running in mock mode in
another terminal:

```sh
npm --prefix backend run smoke
npx playwright install chromium
npm --prefix frontend run smoke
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
  Trigger[Manual check / webhook / demo / scheduler] --> Analyze[Fetch → diff → classify]
  Analyze -->|significant| Strategy[Research → strategize → notify]
  Analyze -->|noise or minor| Record[Record]
  Strategy --> DB
  Record --> DB
  DB --> Alerts[Alert rules → in-app notifications]
  Alerts --> DB
  DB --> Insights[Insights and CSV export]
  DB --> Chat[History chat]
  Onboard & Analyze & Strategy & Record & Chat --> Events[Persisted events → SSE]
```

## API

| Method             | Path                                   | Behavior                                                       |
| ------------------ | -------------------------------------- | -------------------------------------------------------------- |
| GET                | `/health`                              | Process liveness                                               |
| POST               | `/auth/signup`                         | Create an account and set an HTTP-only session cookie          |
| POST               | `/auth/login`                          | Sign in and set an HTTP-only session cookie                    |
| GET                | `/auth/me`                             | Current user, or `null` for a guest                             |
| POST               | `/auth/logout`                         | Revoke the current session                                     |
| GET                | `/companies`                           | Discover company IDs                                           |
| POST               | `/onboarding/start`                    | Queue onboarding from `{ websiteUrl }`                         |
| GET, POST          | `/competitors`                         | List or create competitors                                     |
| GET, PATCH, DELETE | `/competitors/:id`                     | Read, update, delete                                           |
| GET, POST          | `/tracked-pages`                       | List or create tracked pages                                   |
| GET, PATCH, DELETE | `/tracked-pages/:id`                   | Read, enable/disable, delete                                   |
| GET                | `/tracked-pages/:id/snapshots`         | Immutable page history                                         |
| POST               | `/changes/check-now`                   | Queue a fresh check with `{ pageId }`                          |
| POST               | `/webhooks/context`                    | Verify and durably enqueue a monitor event                     |
| GET                | `/changes`                             | Filter by competitor, classification, and ISO `since`          |
| GET                | `/battlecards`                         | Latest strategy per competitor                                 |
| POST               | `/chat`                                | `{ message, competitorId?, since? }`; query stored evidence    |
| GET                | `/agent-runs/:id`                      | Run status, result, and safe error                             |
| GET                | `/events`                              | SSE; optional `runId` filter and `Last-Event-ID` resume        |
| GET                | `/usage`                               | Total reported credits, unknown-credit calls, last 100 calls   |
| GET, POST          | `/alert-rules`                         | List or create change notification rules                       |
| PATCH, DELETE      | `/alert-rules/:id`                     | Update or delete a rule                                        |
| GET                | `/notifications`                       | In-app inbox, optionally `unreadOnly=true`                     |
| GET                | `/notifications/unread-count`          | Unread count for the header badge                              |
| POST               | `/notifications/:id/read`              | Mark one notification read                                     |
| POST               | `/notifications/read-all`              | Mark all notifications read                                    |
| GET, POST          | `/schedules`                           | List or upsert a page check cadence                            |
| DELETE             | `/schedules/:id`                       | Remove a check schedule                                        |
| GET                | `/insights`                            | Aggregated changes, severity mix, top competitors              |
| GET                | `/shark-tank/summary`                  | Public startup, deal, season, industry, and idea-tag counts     |
| GET                | `/shark-tank/startups`                 | Public filtered/paginated startups from the dataset             |
| GET                | `/shark-tank/startups/:id`             | Public terms/categories; saved research only when signed in     |
| POST               | `/shark-tank/startups/:id/competitors` | Live 2–3 sourced competitor discovery (cached 7 days)          |
| GET                | `/shark-tank/competitors/status`       | Total, with-competitors, and pending discovery counts          |
| POST               | `/shark-tank/competitors/run`          | `{ limit?, force? }`; resumable batch competitor discovery     |
| POST               | `/shark-tank/startups/:id/scenario`    | `{ force? }`; sourced current status/valuation (cached 7 days) |
| GET                | `/shark-tank/startups/:id/enrichment`  | Stored full public-source company profile                      |
| POST               | `/shark-tank/startups/:id/enrich`      | `{ force? }`; research and persist one full profile            |
| GET                | `/shark-tank/enrichment/status`        | Total, enriched, failed, and pending profile counts            |
| POST               | `/shark-tank/enrichment/run`           | `{ limit?, force? }`; resumable batch profile enrichment       |
| POST               | `/demo/simulate-change`                | `{ pageId?, content? }`; requires demo mode                    |

`POST /onboarding/start` also accepts `discoverOnly: true`; use the returned run's suggestions with
`POST /onboarding/confirm` (`{ runId, websiteUrls }`) to start tracking a selected subset.
`POST /demo/seed-history` accepts `{}` and preserves existing demo data. `POST /chat` with
`Accept: text/event-stream` returns validated `reset`, `delta`, `done`, or `error` frames.

All routes except `/health`, `/auth/*`, the signed `/webhooks/context` callback, and the three public
Shark Tank reads require the session cookie. Guests never receive saved research fields, and paid
research or batch mutations return `401`. The frontend uses an optimistic route proxy; the API
remains the authoritative authorization boundary.

Lists accept `limit` (1–100) and `offset`. Competitor creation requires `companyId`, `name`, and
`websiteUrl`; pages require `competitorId` and `url`, with optional `kind`, `enabled`, and
`createMonitor`. Bodies, route parameters, and query values are validated with the shared Zod schemas.
Webhooks additionally validate the original raw bytes and the documented event envelope.

### Alerts, schedules, and insights

Every analysis run evaluates the saved change against the company's enabled alert rules. A rule
matches a classification, optionally one competitor and a case-insensitive keyword; one notification
per matching rule and change is written idempotently, so retries cannot duplicate alerts. Onboarding
and the demo seed create a default "Significant changes" rule automatically. Notification delivery is
best-effort like Slack: a delivery failure is traced but never loses the saved change.

Scheduled checks are independent of Context.dev monitors. `POST /schedules` accepts a `pageId` and
one of 60, 360, 720, or 1440 minutes. The backend polls for due schedules every 30 seconds, advances
each claim atomically, and enqueues at most 25 runs per tick; disabling a tracked page pauses its
schedule. Schedules are process-local to one API worker, matching the existing job queue model.

`GET /insights?companyId=…&days=30` aggregates changes over 1–90 days into daily buckets, a severity
mix, and the five most active competitors. The browser's CSV export serializes the loaded change list
locally; no server-side export job or printer-friendly PDF is included.

### Shark Tank India dataset

The bundled [`backend/data/shark-tank-india.csv`](backend/data/shark-tank-india.csv) contains 702
rows from the public [satya-thirumani/shark-tank-india](https://github.com/satya-thirumani/shark-tank-india)
dataset. It is copied into PostgreSQL by `db:import-shark-tank`, which is safe to rerun and skips
existing startup IDs. The imported funding details are the deal terms recorded for the televised
pitch (ask, accepted offer, equity, debt, valuation, shark-by-shark split, and conditions). Later
funding rounds are not part of the CSV; the enrichment pipeline below researches and stores them
separately when available. Missing CSV fields remain `null` instead of being invented. The
repository includes the dataset file, but the upstream project does not ship an explicit license
file; check with the publisher before commercial reuse.

Each row receives deterministic `ideaCategories` derived from its name and business description (for
example `AI & Automation`, `Functional Foods`, `Marketplaces & Commerce`, or
`HealthTech & Diagnostics`), with a broad industry tag as the final fallback. Every startup has at
least one tag. Fresh imports tag new rows; `db:backfill-shark-tank` tags rows imported before the
taxonomy existed, and startup also backfills untagged rows.

`/shark-tank/startups` accepts `season`, `industry`, `ideaCategory`, `fundedOnly`, `search`, `limit`
(1–100), and `offset`. Competitor discovery returns two to three distinct competitors, stores at most
three, and only accepts official brand website origins backed by a live source URL from the
configured research gateway; forums, listicles, and review or aggregator pages are excluded. It
never invents a competitor or fact. It calls the configured LLM with live search evidence. If both
LLM providers are unavailable, competitor discovery uses Context.dev research answers when
available and otherwise fails closed rather than storing unranked candidates; current-scenario
research and profiles still fall back to a conservative summary built from live search evidence.
It records operating status, reported valuation, valuation date, latest funding,
scale, and source links. No valuation is estimated: a missing public figure stays
`null` and renders as "Not publicly reported". Both research results are persisted for seven days;
`{ "force": true }` refreshes a cached scenario or competitor list, and both batch endpoints accept
`force` to refresh cached rows. Competitor batches process startups whose list is missing or older
than seven days
sequentially with a short delay, record per-startup failures, and are resumable with
`npm --prefix backend run db:discover-shark-tank-competitors 10` (append `--force` to refresh every
row). Agent web research prefers ZenRows and falls back to Context.dev when no ZenRows key is
configured. Context.dev can also synthesize competitor answers when the LLM providers are
unavailable; research consumes paid provider credits and may consume LLM tokens, so it runs on
demand or in bounded batches rather than for all 702 startups at once. Rows that exhaust their five
attempts are recorded as failed and skipped; to retry them, clear
`competitorAttempts`/`competitorLastError` for those rows and run the batch again.

Full company profiles are stored in the `SharkTankEnrichment` table and returned on the startup
detail response. Each profile captures founders and roles, founding year, headquarters, company and
business-model descriptions, products, operating status, reported valuation and date, latest
funding, revenue or scale, employees, customers, milestones, funding rounds with investors, pitch
summary, notes, and source URLs. The enrichment pipeline performs a live web search through the
configured research gateway (ZenRows, or Context.dev as fallback), asks for structured output, and
finally stores a conservative profile built only from search evidence. It never infers founders, valuations, funding amounts, or investors: unreported
fields stay `null`. Profiles are cached for seven days;
`{ "force": true }` refreshes one or a batch of profiles. Batch runs process pending rows first,
stop after five failed attempts per startup, and are resumable with
`npm --prefix backend run db:enrich-shark-tank 10` (append `--force` to refresh). Profiles that
exhaust their attempts stay failed until `enrichmentAttempts`/`enrichmentLastError` are cleared.
Enrichment uses paid credits and should be run in bounded batches.

## Configuration

Copy the project-level `.env.example` files; real `.env` files, local databases, generated clients,
screenshots, logs, and dependency stores are ignored by Git.

| Variable                                    | Purpose / default                                               |
| ------------------------------------------- | --------------------------------------------------------------- |
| `MOCK_CONTEXT`, `MOCK_LLM`, `DEMO_MODE`     | `true` locally, `false` in production; demo requires both mocks |
| `LLM_PROVIDER`                              | `mistral` or `nvidia`; default `mistral`                        |
| `MISTRAL_MODEL`, `NVIDIA_MODEL`             | Provider model identifiers, configurable independently          |
| `MISTRAL_API_KEY`, `NVIDIA_API_KEY`         | Both required with `MOCK_LLM=false` to support failover         |
| `LLM_MAX_ATTEMPTS`, `LLM_RETRY_BASE_MS`     | 3 attempts per provider; 250 ms exponential base                |
| `LLM_TIMEOUT_MS`                            | 30,000 ms per model invocation                                  |
| `NVIDIA_BASE_URL`                           | `https://integrate.api.nvidia.com/v1`                           |
| `CONTEXT_DEV_API_KEY`                       | Research fallback and monitor lifecycle SDK key                  |
| `ZENROWS_PROFILE_API_KEY`                   | Company profile page fetches; falls back to `ZENROWS_API_KEY`    |
| `ZENROWS_COMPETITOR_API_KEY`                | Competitor page verification; falls back to `ZENROWS_API_KEY`    |
| `ZENROWS_API_KEY`                           | Agent search/fetch key; legacy `Zenrow_api` is accepted          |
| `ZENROWS_JS_RENDER`, `ZENROWS_TIMEOUT_MS`   | Optional JS rendering and fetch timeout; defaults `false`, `20000` |
| `CONTEXT_WEBHOOK_URL`                       | HTTPS callback base for live monitor creation                   |
| `CONTEXT_WEBHOOK_SECRET`                    | Optional signing secret for externally provisioned monitors     |
| `SCRAPE_CACHE_TTL_MS`                       | 300,000 ms; manual and webhook checks bypass cache              |
| `API_PUBLIC_URL`                            | `http://localhost:4000`; public screenshot/callback base        |
| `SLACK_WEBHOOK_URL`                         | Optional Slack incoming webhook; unset means skip notification  |
| `DATABASE_URL`                              | PostgreSQL URL, e.g. Neon with `sslmode=require`                |
| `LIVE_DATABASE_URL`                         | Optional separate PostgreSQL database for `verify:context`      |
| `HOST`, `PORT`, `CORS_ORIGINS`, `LOG_LEVEL` | API listener, exact CORS origins, Pino level                    |
| `NEXT_PUBLIC_API_URL`                       | Web-only public API base, inlined at build time                 |

For live operation, set `NODE_ENV=production` (which forces all three flags to `false` and rejects
explicit mock/demo overrides), then configure credentials. In development set `DEMO_MODE=false` and
disable the relevant mocks.
Keep `MOCK_LLM=true` if only web research credentials are available: web data is live, while
classification and strategy remain deterministic demo reasoning. With `MOCK_LLM=false`, both
Mistral and NVIDIA keys are required for provider failover; provider HTTP failures are retried and
the alternate provider is attempted. If both LLM providers are unavailable, profiles still use
sourced fallback data and competitor discovery uses Context.dev answers when configured; without
either source of ranking it fails closed. Set `DATABASE_URL` to a separate PostgreSQL
database to keep real observations apart from fixture history, then run
`npm --prefix backend run db:migrate` and restart.
Live monitors are created during onboarding only when a callback URL is configured, or explicitly
with `createMonitor: true` when adding a page. Page IDs are appended to callbacks so per-monitor
signing secrets can be selected **before** parsing JSON. Pausing/deleting tracked pages also
pauses/deletes their remote monitors. Provider keys and monitor secrets never appear in API DTOs.

Context.dev SDK retries are disabled to keep usage bounded. Its actual header/metadata credit amount
is recorded per call; unavailable amounts remain `null`, not an invented estimate. Mock calls and
local cache hits cost zero. Screenshots returned as image data URLs are stored locally and served
under `/screenshots`; mock images are clearly marked fixtures.

For a bounded live integration check, configure `CONTEXT_DEV_API_KEY` and a separate
`LIVE_DATABASE_URL` in ignored `backend/.env`, then run `npm --prefix backend run verify:context`. It
captures Linear's pricing page through the worker and emits the normal agent trace, persists a
snapshot, and records reported credits. This command always uses live Context.dev, mock reasoning, and
that separate PostgreSQL database; it may consume provider credits. No monitor is created.
Network-denied environments report a transport code such as `EACCES`; that does not establish whether
the key is valid. No live-provider success is claimed here.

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
`API_PUBLIC_URL=https://YOUR_TUNNEL_HOST` in the backend environment, restart, then confirm onboarding
or add a tracked page with `createMonitor: true`. RivalWatch appends the page ID to the callback and
persists each monitor's signing secret. Changing a tunnel hostname requires recreating existing
monitors. Cloudflare Quick Tunnels do not support SSE, so keep `/events` on the local API URL.
These are development tunnel instructions. Protected routes require a RivalWatch session; keep
admin-only batch scripts and the tunnel behind an access-controlled gateway for shared deployments.

## Scripts and layout

Run commands from the repository root with `npm --prefix <project> run <script>`, or from inside the
matching project folder.

Backend scripts (`npm --prefix backend run <script>`):

| Command                              | Purpose                                                      |
| ------------------------------------ | ------------------------------------------------------------ |
| `dev`                                | Watch and run the API                                        |
| `build`                              | Generate Prisma Client and compile to `dist/`                |
| `start`                              | Run the compiled server (`dist/server.js`)                   |
| `typecheck`                          | Strict app and Prisma tooling checks                         |
| `test`, `test:watch`                 | Vitest unit and optional PostgreSQL integration tests        |
| `db:setup`                           | Generate the client and apply migrations (run explicitly)    |
| `db:generate`, `db:migrate`          | Client and committed migrations                              |
| `db:seed`                            | Idempotent demo seed                                         |
| `db:import-shark-tank`               | Upsert the bundled 702-row public CSV                        |
| `db:backfill-shark-tank`             | Tag already-imported startups with idea categories           |
| `db:enrich-shark-tank`               | Research and persist full profiles in bounded batches        |
| `db:discover-shark-tank-competitors` | Discover and persist 2–3 sourced competitors in bounded runs |
| `db:clear-demo`                      | Remove the synthetic demo workspace and related rows         |
| `smoke`                              | HTTP and live SSE smoke test against the running mock API    |
| `verify:context`                     | Bounded live Context.dev capture                             |
| `lint`, `lint:fix`                   | ESLint over the backend                                      |
| `format`, `format:check`             | Prettier write/check for the backend                         |

Frontend scripts (`npm --prefix frontend run <script>`):

| Command                  | Purpose                                      |
| ------------------------ | -------------------------------------------- |
| `dev`                    | Next.js dev server on port 3000              |
| `build`, `start`         | Production build and server                  |
| `typecheck`              | `next typegen` plus strict TypeScript checks |
| `test`, `test:watch`     | Vitest component and unit tests              |
| `smoke`                  | Playwright browser workflow smoke test       |
| `lint`, `lint:fix`       | ESLint with Next.js rules over the frontend  |
| `format`, `format:check` | Prettier write/check for the frontend        |

`backend/src/{routes,controllers,services,repositories,integrations,agents,llm,config,middleware,utils,types}`
contains the layered backend; Prisma schema, migration, and seed entry point live in
`backend/prisma`. `frontend/src/app` contains thin routes;
`src/components/{layout,competitors,changes,agent-feed,chat,shark-tank,ui}` contains feature
components and shadcn/ui primitives. `src/hooks` owns query, SSE, chat, onboarding, and Shark Tank
state. `src/lib` owns the schema-validating API client and view transformations. The company selector
persists only a local company ID, never credentials. Lists currently display up to 100 records.

For production, run `npm --prefix frontend run build` and `npm --prefix backend run build`, apply
`npm --prefix backend run db:migrate`, then start each project with `npm --prefix backend run start`
and `npm --prefix frontend run start` in separate processes.
Run one API worker per database: startup recovery requeues in-flight runs, so concurrent workers
would reset each other's jobs. Shutdown stops accepting work, closes SSE clients, drains the worker,
and disconnects Prisma, with a ten-second process deadline.

## Conventions

- Kebab-case files, PascalCase components/types/classes, camelCase functions.
- Routes → controllers → services → repositories/integrations; agents orchestrate those services.
- Strict TypeScript, `unknown` at external boundaries, Zod validation, and inferred shared types.
- The shared schemas live in `frontend/src/shared` and `backend/src/shared`. The frontend imports them
  through the `@rivalwatch/shared` TypeScript path alias; the backend imports them with relative paths
  and the `.js` extensions required by Node ESM. Update both copies together.
- Use `.js` relative imports in backend ESM. Web `@/*` resolves to `src`; `@shared/*` is a source
  alias for bundlers.
- Expected HTTP failures use `AppError`; logs are structured and omit request bodies and URLs.
- Tests are colocated as `*.test.ts`; non-trivial logic has unit or workflow integration coverage.

See [architecture and graph diagrams](docs/architecture.md), the
[official Context.dev SDK guide](https://docs.context.dev/sdks/typescript), and
[webhook verification reference](https://docs.context.dev/webhooks).
