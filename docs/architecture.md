# RivalWatch architecture

## Layers and persistence

Express routers bind controllers; controllers validate transport inputs and call services. Services
own workflows, repositories own Prisma operations, and integrations own Context.dev/Slack calls.
Shared Zod schemas define API DTOs and structured model results. Dates are ISO strings at HTTP
boundaries, while repositories retain native Prisma date/JSON types internally.

PostgreSQL stores Company, Competitor, TrackedPage, immutable Snapshot, Change, Battlecard, and AgentRun.
AgentEventRecord, UsageLog, and ScrapeCache add durable tracing, credit accounting, and scrape reuse.
AlertRule and Notification implement the in-app alert inbox; CheckSchedule stores per-page cadence.
The committed SQL migrations match `schema.prisma`; Prisma 7 uses the official `@prisma/adapter-pg`
driver adapter. The seed is transactional and idempotent, with four days of fictional history, a
default alert rule, and a daily schedule for every seeded page.

## Change-analysis graph

```mermaid
flowchart TD
  Start([Start]) --> Fetch[fetchSnapshot: fresh scrape and immutable snapshot]
  Fetch --> Diff[diff: normalize whitespace and bound computation]
  Diff --> Classify[classify: validated Zod structured result]
  Classify --> Decision{classification}
  Decision -->|significant| Research[research: Context.dev search and sourced answer]
  Research --> Strategize[strategize: implications and recommendation]
  Strategize --> Notify[notify: persist Change and Battlecard, then optional Slack]
  Notify --> Alerts[evaluate alert rules → in-app notifications]
  Alerts --> End([End])
  Decision -->|minor or noise| Record[record: save changed evidence without notification]
  Record --> Alerts
```

Both this graph and onboarding use `@langchain/langgraph` StateGraph with typed Annotation state.
An initial capture becomes a baseline. Identical normalized content produces no Change; actual
noise/minor changes remain available in stored history. Truncated diffs are explicitly marked,
and full source content stays in snapshots. Mock classification is deterministic; live classification
and strategy use LangChain structured output followed by Zod validation.

Model selection is configured by `LLM_PROVIDER`. Mistral uses `ChatMistralAI`; NVIDIA uses
`ChatOpenAI` against its OpenAI-compatible base URL. SDK retries are disabled; the common fallback
wrapper owns bounded exponential retries, then switches providers and logs/emits every retry/fallback.
Both provider keys are required in live LLM mode. Page text and research are treated as untrusted
evidence in model prompts. Chat uses a read-only history tool via a ReAct agent; mock chat queries
the same repository evidence directly and cites source URLs and observation dates.

## Onboarding graph

```mermaid
flowchart TD
  URL[Company URL] --> Brand[getBrand: company profile and description]
  Brand --> Discover[discoverCompetitors: search plus structured discovery]
  Discover --> Verify[Validate 3–5 distinct origins against search evidence]
  Verify --> Review{discoverOnly?}
  Review -->|yes| Suggestions[Return suggestions without tracking]
  Suggestions --> Confirm[User confirms a sourced subset]
  Confirm --> Capture[capturePages: map each selected competitor site]
  Review -->|no: legacy automatic mode| Capture
  Capture --> Select[Select discovered pricing, changelog, and careers URLs]
  Select --> Scrape[Scrape Markdown, JSON, screenshot]
  Scrape --> Store[(Persist competitor, pages, baseline snapshots)]
  Store --> Monitor[Create monitors when mock mode or callback is configured]
  Monitor --> End([End])
```

Missing page kinds are traced; the graph does not invent undiscovered page URLs. Discovery rejects
unsourced or duplicate competitor domains. Re-running onboarding upserts companies/competitors/pages
and preserves existing baselines rather than duplicating them.

## Jobs, webhooks, and events

```mermaid
sequenceDiagram
  participant Caller
  participant API
  participant DB as PostgreSQL
  participant Worker
  participant Graph
  participant SSE
  Caller->>API: Manual check / onboarding / demo / signed webhook
  API->>API: Validate inputs; verify webhook raw bytes first
  API->>DB: Persist queued AgentRun with unique external event ID
  API-->>Caller: 202 + run ID
  Worker->>DB: Atomically claim queued run
  Worker->>Graph: Invoke workflow
  loop Each node / tool / retry / result / error
    Graph->>DB: Persist AgentEventRecord
    DB-->>SSE: Publish committed event
    SSE-->>Caller: agent-event frame with UUID cursor
  end
  Worker->>DB: Store completion/failure and result
```

The worker is single-process and serial. Queued work survives restart;
interrupted non-chat jobs return to the queue, while interrupted synchronous chats become failed.
Snapshots and Changes are unique per analysis run, limiting duplicate records during recovery.
External calls and Slack delivery have at-least-once semantics across crashes, not exactly-once
delivery. There is no distributed worker lease; use one API process per database.

A separate in-process scheduler polls `CheckSchedule` every 30 seconds, atomically advances due rows,
and enqueues analysis jobs (at most 25 per tick). It is started and drained with the runtime, so
shutdown does not leave a half-processed tick. Context.dev monitors remain an independent trigger.
After every saved change, `AlertService` evaluates enabled rules (classification, competitor, and
case-insensitive keyword) and upserts notifications keyed by `(alertRuleId, changeId)`; a failure is
traced but cannot undo the change. `InsightService` aggregates stored changes in SQL, then buckets and
ranks them in memory for `GET /insights`.

The event bus serializes persistence before live delivery. Nodes emit start/result/error events;
integration calls and LLM attempts emit tool/retry events. SSE subscribes before replay to close the
replay/live race, supports `Last-Event-ID` and `runId`, sends heartbeats, and bounds slow-client buffers.
All events are replayable from the database. `/agent-runs/:id` provides durable status independently.

Context.dev signatures follow its documented `t=<unix>,v1=<hex>` format: HMAC-SHA256 over
`timestamp.rawBody`, constant-time comparison, and a five-minute timestamp tolerance. Monitor
callbacks include a page ID so the receiver can look up the signing secret before parsing JSON.
`X-Context-Id` must match the envelope ID and is stored as a unique deduplication key. Configured
secrets always require a valid signature; unsigned deliveries are accepted only in Context mock mode.

## Context.dev, credits, and screenshots

The integration calls the official `context.dev` SDK, pinned to 3.7.0. Operations are `web.search`,
`web.scrape`, `web.mapUrls`, `web.answers`, `brand.retrieve`, and `monitors.create`; monitor lifecycle
uses SDK update/delete. The adapter checks per-output success flags. Markdown failures fail the
scrape; missing optional JSON/screenshots produce explicit warnings. Screenshots arrive as data URLs,
are bounded and stored by content hash, and become local HTTP URLs. Mock images are labeled fixtures.

The scrape cache is a separate durable table keyed by URL, output options, and mock/live mode.
Unexpired cached results and concurrent equivalent requests avoid duplicate calls. Manual and webhook
analysis request fresh content locally and with Context.dev `maxAgeMs: 0`. Usage logs store reported
credit amounts, cache/mock flags, duration, and outcome. Missing credit metadata is recorded as unknown;
mock calls and local cache hits are zero. Provider keys, monitor secrets, request bodies, and query
strings are excluded from DTOs and routine request logs.

## Verification

Vitest covers diff bounds/normalization, structured classification parsing, bounded LLM failover,
raw-body signatures and webhook handling, cache/usage behavior, event ordering, alert rule matching,
insight aggregation, schedule claiming/enqueueing, production env defaults, new route validation, and
optional PostgreSQL workflow integration. Testing Library covers event validation/deduplication/reconnect/cleanup,
change-card diff/strategy rendering, and CSV escaping. `npm --prefix backend run smoke` tests a running mock API plus an actual SSE
reader. `npm --prefix frontend run smoke` exercises the browser workflow and checks for browser errors
and mobile overflow. Each project's npm lockfile fixes dependency resolution for local runs and CI.

## Frontend

```mermaid
flowchart LR
  Routes[Next.js App Router server pages] --> UI[Small feature client components]
  UI --> Hooks[Query / onboarding / chat / alert / schedule / insight hooks]
  Hooks --> Client[Typed fetch client + shared Zod contracts]
  Client --> REST[Express REST and POST chat stream]
  SSE[GET events: EventSource] --> Trace[Shared trace provider]
  Trace --> Feed[Accessible live feed]
  Trace --> Refresh[Invalidate TanStack Query cache]
  Refresh --> Hooks
  Workspace[Selected company] --> Hooks
```

One shared EventSource validates incoming events, deduplicates IDs, bounds its visible history, and
preserves native reconnect cursors. Terminal reconnects use a validated `after` query cursor. Query
hooks select the current company and refetch after trace updates; periodic refetch is a recovery path.
Pages/components render view state; API calls and stream parsing stay in hooks/services.
`/alerts` manages rules and the notification inbox, `/insights` renders aggregates and exports CSV
from the loaded change list, and tracked-page rows set per-page schedules. All new mutations
invalidate the shared `dataKey` query namespace, so trace and SSE updates refresh them too.
`POST /chat` streams LangGraph message chunks in live LLM mode and a single deterministic answer
frame in mock mode. Provider retries reset partial output; the final envelope contains the saved answer.

Context.dev keys remain API-only. `npm --prefix backend run verify:context` is a live worker capture
against Linear's
pricing page in a separate database. Transport-denied environments cannot verify credentials, so mock
acceptance and live-provider verification are reported separately.

## References

- [Context.dev agent quickstart](https://docs.context.dev/agent-quickstart)
- [Official TypeScript SDK](https://docs.context.dev/sdks/typescript)
- [Scrape outputs](https://docs.context.dev/scrape/overview)
- [Structured JSON extraction](https://docs.context.dev/scrape/json)
- [Monitor creation](https://docs.context.dev/api-reference/monitors/create)
- [Webhook verification and delivery](https://docs.context.dev/webhooks)
- [LangGraph graph API](https://docs.langchain.com/oss/javascript/langgraph/graph-api)
- [Prisma PostgreSQL setup](https://www.prisma.io/docs/v7/prisma-orm/quickstart/postgresql)
