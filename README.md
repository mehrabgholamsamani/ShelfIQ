# ShelfIQ

> Retail shelf intelligence that turns observations into prioritized field action.

ShelfIQ is a full-stack retail execution platform for a fictional Finnish beverage company. It turns shelf photos into validated product observations, converts repeated execution gaps into explainable business priorities, and builds a practical daily route for the field representative who can fix them.

It is not an AI image demo wrapped in a dashboard. The interesting part begins after a model returns an answer: ShelfIQ validates that answer, matches it against a controlled catalog, writes observations transactionally, detects persistent issues with deterministic rules, balances opportunity against travel cost, and verifies whether a later store visit genuinely resolved the problem.

All companies, retailers, stores, products, and commercial patterns in this repository are fictional. The demo dataset is deterministic and synthetic.

## Live deployment

**[Open ShelfIQ on Google Cloud](https://shelfiq-505214.web.app)**

ShelfIQ is deployed end to end on Google Cloud, not only described as a target architecture. Firebase Hosting serves the React application, Cloud Run serves the Fastify API, a Cloud Run worker pool processes the durable PostgreSQL queue, Cloud SQL stores the operational model, and private Cloud Storage holds uploaded shelf evidence. Cloud Build publishes one immutable container image that is reused by the API, worker, migration job, and seed job.

| Surface         | Live resource                                                                        |
| --------------- | ------------------------------------------------------------------------------------ |
| Web application | [shelfiq-505214.web.app](https://shelfiq-505214.web.app)                             |
| API health      | [Cloud Run `/health`](https://shelfiq-api-391061823358.europe-north1.run.app/health) |
| Region          | `europe-north1`                                                                      |
| Runtime         | Cloud Run service + Cloud Run worker pool                                            |
| Data            | Cloud SQL for PostgreSQL 17 + private Cloud Storage                                  |
| Delivery        | Cloud Build + Artifact Registry + explicit migration jobs                            |

The live environment is intentionally a public portfolio demo. It uses seeded fictional data and cost-conscious resource limits; it is not presented as a production tenant deployment.

## Why this project exists

Retail and FMCG teams can collect hundreds of store observations without answering the operational question that matters:

> Which stores should I visit today to fix the most important shelf problems without wasting time driving?

A flat issue list is not enough. It treats a recurring out-of-stock at an important nearby store like a minor facing gap several hours away. It also leaves difficult engineering questions unanswered:

- How can image analysis be useful without trusting a model to mutate business data?
- How do malformed, uncertain, or unknown detections enter the system safely?
- How does background processing survive retries and duplicate workers?
- When should one bad observation become a persistent execution issue?
- How can priority remain transparent instead of becoming an unexplained score?
- How do business value, available time, and travel distance become one feasible route?
- Who decides that an issue is resolved: the model or the application?

ShelfIQ is a focused answer to those questions. Gemini interprets images; typed application workflows own every business decision.

## Product highlights

- Retail overview with availability, facing compliance, share of shelf, execution gaps, trends, categories, and recent visits.
- Date, retailer, region, and category filters backed by real API query parameters.
- Store explorer with OpenStreetMap, compliance markers, search, filters, and store previews.
- Store, visit, and scan detail views with historical observations and target comparisons.
- JPEG, PNG, and WebP upload flow with file-size, declared MIME, and binary-signature validation.
- Asynchronous shelf analysis through interchangeable Mock and Gemini analyzers.
- Strict structured-output validation, controlled matching, and explicit MATCHED, LOW_CONFIDENCE, and UNMATCHED states.
- Persistent issue detection for out-of-stock, assortment, facings, and shelf-share gaps.
- Explainable 0-100 Opportunity Scores with visible components and deterministic reasons.
- Smart Route planning under start location, time, region, score, and maximum-store constraints.
- Mobile field mode with route start, arrival, skip, verification upload, and stop completion.
- Before/after evidence where application rules, never Gemini, decide whether an issue is resolved.
- Deterministic synthetic history across 25 stores, three retailers, four Finnish cities, 18 products, 300+ visits, and 90 days.
- A verified Google Cloud deployment with immutable delivery, explicit migrations, private object storage, pinned secrets, least-privilege runtime identities, and health checks.

## Product tour

### See the network before choosing the work

The overview brings compliance, availability, shelf share, execution gaps, and historical trends into one filterable operating view. A category manager can move from network health to the exceptions that need attention without assembling a report first.

![ShelfIQ overview dashboard with retail execution KPIs and trends](screenshots/Screenshot%202026-08-11%20175256.png)

### Find the stores where execution is breaking down

The store explorer combines geographic context with sortable performance data. Search and business filters narrow the network while map markers make regional clusters and critical stores immediately visible.

![ShelfIQ store explorer with a map of Finland and compliance-ranked stores](screenshots/Screenshot%202026-08-11%20175324.png)

### Understand the store, not just its score

Each store has a longitudinal view of compliance, availability, shelf share, audit history, and open execution gaps. Teams can investigate what changed and continue into the visits, scans, products, and issues behind the headline metric.

![ShelfIQ store detail showing compliance history and operational context](screenshots/Screenshot%202026-08-11%20175703.png)

### Turn opportunity into a feasible field route

Smart Route balances issue value against travel time and the representative's available day. The result is an ordered route with visible opportunity scores, travel estimates, and the specific shelf problems worth inspecting at every stop.

![ShelfIQ Smart Route showing an optimized Tampere field route](screenshots/Screenshot%202026-08-11%20175355.png)

## Demo workflow

1. Open **Overview** and filter analytics by retailer, region, category, or date.
2. Browse **Stores** and inspect the intentionally weak NorthPeak Zero pattern in Tampere.
3. Open a store, historical visit, completed shelf scan, and persistent issue.
4. Open **Smart Route**, start from Tampere city centre, and set the available time and maximum stores.
5. Optimize the day and inspect why each store was selected.
6. Save and start the route, then mark the first stop as **Arrived**.
7. Review the affected products and upload a verification shelf image.
8. The worker analyzes the image, validates and matches observations, recalculates metrics, and reruns issue rules.
9. If the new observation satisfies the configured target, ShelfIQ records a verified resolution with before/after evidence.
10. Complete the stop and confirm that the issue timeline and operational counts have updated.

Mock mode makes this entire workflow deterministic and requires no external API key. Gemini mode exercises the same boundaries with a real multimodal provider.

## Architecture at a glance

```text
                                      React / TypeScript
                              analytics / maps / field mode
                                              │
                                      REST + multipart
                                              ▼
                                     Fastify / TypeScript
                           Zod contracts / domain services / logs
                                              │
                    ┌─────────────────────────┼──────────────────────────┐
                    │                         │                          │
                    ▼                         ▼                          ▼
             PostgreSQL + Prisma       StorageProvider          PostgreSQL job queue
              business records        local disk / GCS                  │
                                                                         ▼
                                                                    Job worker
                                                                         │
                                                                         ▼
                                                                  ShelfAnalyzer
                                                               ┌─────────┴─────────┐
                                                               ▼                   ▼
                                                              Mock               Gemini
                                                               └─────────┬─────────┘
                                                                         ▼
                                                        validation + product matching
                                                                         ▼
                                                              detections + metrics
                                                                         ▼
                                                           deterministic issue engine
                                                                         ▼
                                                            opportunity score engine
                                                                         ▼
                                                                  Smart Route
                                                                         ▼
                                                        field visit + verification scan
                                                                         ▼
                                                            verified issue resolution
```

ShelfIQ is a modular monolith. The API, worker, domain services, and database live in one understandable codebase, while the worker runs as a separate process. That keeps transactions cohesive and deployment simple without introducing Kafka, Redis, Kubernetes, or microservice boundaries the product does not need.

| Area            | Implementation                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| Frontend        | React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, Recharts, Leaflet               |
| API             | Node.js, Fastify, TypeScript, Zod, multipart uploads, consistent REST errors                         |
| Persistence     | PostgreSQL, Prisma schema and migrations, parameterized raw SQL                                      |
| Shelf analysis  | ShelfAnalyzer interface, deterministic Mock analyzer, Gemini structured output                       |
| Background work | PostgreSQL jobs with atomic claims, retries, stale-lock recovery, and idempotent writes              |
| Storage         | StorageProvider with local disk and private Google Cloud Storage implementations                     |
| Routing         | Haversine estimates, opportunity-per-minute selection, nearest-neighbor ordering, 2-opt              |
| Quality         | ESLint, strict TypeScript, Vitest, React Testing Library, Docker Compose, GitHub Actions             |
| Deployment      | Live on Firebase Hosting, Cloud Run, Cloud SQL, Cloud Storage, Secret Manager, and Artifact Registry |

## Engineering decisions that matter

### The model observes; the application decides

Gemini cannot create products, change targets, open or resolve issues, calculate priority, or choose a route. It receives an image and the known catalog and returns candidate observations. ShelfIQ independently parses the result with Zod, clamps coordinates, applies limits, matches only existing products, classifies uncertainty, and writes accepted observations in a database transaction.

This boundary prevents the most damaging AI failure in this product: a plausible model response silently becoming business truth.

### Unknown products remain unknown

ShelfIQ never lets image analysis expand the catalog. Matching checks exact SKU, normalized product name, and configured aliases. Weak or missing matches become LOW_CONFIDENCE or UNMATCHED; the original candidate values can be retained for debugging without inventing a Product record.

### PostgreSQL is also the durable job queue

An upload returns 201 Created immediately with a queued scan. A separate worker claims jobs with FOR UPDATE SKIP LOCKED, records lifecycle timestamps, advances discrete progress steps, and retries bounded failures.

This avoids adding queue infrastructure for a portfolio-scale workload while still demonstrating durable state, concurrency control, crash recovery, retry limits, and idempotency. Completed jobs cannot be claimed again, and detection writes are transactional.

### One bad scan does not automatically become a new problem

Issue rules are deterministic and live in a dedicated domain layer. Required products with zero observations create availability or assortment gaps; observed facings below configured targets create facing gaps; category share below target creates a shelf-share gap.

Repeated observations update the existing open issue instead of creating duplicates. firstSeenAt, lastSeenAt, and occurrenceCount make persistence visible and give prioritization a stronger signal than a single noisy scan.

### Priority is explainable by construction

ShelfIQ does not show a mysterious score generated by a model. Each open issue receives an additive score whose components are returned by the API and rendered in the UI:

```text
30 × severity factor
+ 20 × min(occurrence count / 3, 1)
+ 20 × clamp((target - observed) / target, 0, 1)
+ 15 × store priority weight
+ 10 × product priority weight
+  5 × max(0, 1 - age in days / 30)
```

Severity factors are Low 0.25, Medium 0.50, High 0.75, and Critical 1.00. Store and product priorities are normalized configuration values, not invented revenue estimates. Scores below 45 are Low Priority, scores from 45 are Medium Priority, and scores from 75 are High Priority.

The API also returns deterministic reasons such as:

- Critical out-of-stock: NorthPeak Zero 330ml
- Repeated across three observations
- Large target gap: 0 observed / 4 target
- High-priority product affected
- Seen today

### Store priority does not reward unlimited trivial issues

A store can contain several open issues, but simply summing all of them would let stores with many small problems dominate. Store opportunity uses:

```text
highest issue score
+ 20% of the second issue
+ 10% of the third issue
capped at 100
```

The strongest reason to visit remains dominant while additional work at the same store still adds limited bundling value.

### Smart Route balances opportunity against travel cost

The optimizer does not send a representative 190 km away merely because that store scores slightly higher.

1. Load stores with unresolved issues and calculate store opportunity.
2. Apply the optional region and minimum-score filters.
3. Estimate travel with the RoutingProvider abstraction.
4. Greedily select feasible stores by opportunity per travel-plus-service minute.
5. Order the selected set with nearest-neighbor from the chosen starting point.
6. Improve the order with deterministic 2-opt passes.
7. Recalculate the route and enforce the available-time and stop constraints.

The mandatory local provider uses Haversine distance, a 45 km/h planning speed, and 30 service minutes per store. For roughly 25 candidates and at most 10 stops, the approach remains small, deterministic, testable, and understandable. It is intentionally a planning heuristic, not an industrial vehicle-routing solver or turn-by-turn navigation system.

### Resolution requires evidence and a rule

Gemini can report that NorthPeak Zero appears with four facings. It cannot declare an issue resolved. The application loads the configured target, compares the validated observation, and records VERIFIED_RESOLUTION only when the relevant rule passes.

The issue timeline connects detection, repeated observation, route selection, field arrival, verification scan, and resolution. Before value, after value, target, source scan, and timestamp remain auditable.

### Local and cloud infrastructure share the same interfaces

The application remains fully usable without Gemini or Google Cloud:

- MockShelfAnalyzer and GeminiShelfAnalyzer implement the same boundary.
- LocalStorageProvider and GcsStorageProvider implement the same storage contract.
- StraightLineRoutingProvider guarantees deterministic route planning without a network service.

Provider selection happens through environment variables, and secrets stay in the API/worker environment rather than the React bundle.

## Shelf-analysis workflow

```mermaid
flowchart LR
  Upload[Upload image] --> File[Size, MIME and signature validation]
  File --> Store[Local storage or private GCS]
  Store --> Queue[(PostgreSQL job)]
  Queue --> Claim[Atomic worker claim]
  Claim --> AI[Mock or Gemini analyzer]
  AI --> Schema[Strict Zod validation]
  Schema --> Match[Catalog matching]
  Match --> Tx[Transactional observations]
  Tx --> Metrics[Scan metrics]
  Metrics --> Rules[Issue rules]
  Rules --> Dashboard[Analytics and issues]
```

The UI polls GET /api/scans/:id/status while work is active and stops after completion or failure. Users see meaningful stages—queued, analyzing, matching, calculating, complete—rather than a fake percentage.

## Verification workflow

```mermaid
sequenceDiagram
  participant Rep as Field representative
  participant API as Fastify API
  participant DB as PostgreSQL
  participant Worker as Job worker
  participant Analyzer as Mock / Gemini
  participant Rules as Rule engine

  Rep->>API: Arrive at route stop
  Rep->>API: Upload verification shelf image
  API->>DB: Create visit, scan, and queued job
  API-->>Rep: 201 QUEUED
  Worker->>DB: Atomically claim job
  Worker->>Analyzer: Image and known catalog
  Analyzer-->>Worker: Candidate observations
  Worker->>Rules: Validated matched observations and targets
  Rules->>DB: Resolve only when target rule passes
  DB-->>Rep: Before/after evidence and VERIFIED_RESOLUTION
```

## Retail analytics

Dashboard metrics use the latest completed visit per store inside the selected window so frequently audited stores do not dominate the result.

| Metric                | Definition                                                       |
| --------------------- | ---------------------------------------------------------------- |
| Availability          | Required products detected / required products expected × 100    |
| Assortment compliance | Required products detected / required products expected × 100    |
| Facing compliance     | Sum of min(observed, target) / sum of target facings × 100       |
| Share of shelf        | NorthPeak category facings / all detected category facings × 100 |
| Execution gaps        | Missing required products + missing target facings               |
| Store compliance      | 50% availability + 30% facing compliance + 20% shelf share       |

Over-facing one product cannot hide another product's shortfall because facing contribution is capped at each product's target. Empty denominators return zero. ShelfIQ deliberately avoids fake revenue, margin, or sales-lift metrics.

## SQL highlights

Prisma handles normal transactional CRUD. Analytics and queue coordination use PostgreSQL directly through Prisma's tagged Prisma.sql and $queryRaw APIs; user-controlled filters remain bound parameters.

- **Latest store compliance:** DISTINCT ON selects the latest qualifying visit per store. Observation CTEs aggregate facings, and left joins retain missing required products.
- **Weekly shelf trends:** one latest observation per store/week prevents frequently visited stores from receiving extra weight.
- **Concurrent job claiming:** FOR UPDATE SKIP LOCKED selects one available job while concurrent workers skip its locked row.

## Synthetic data that tells a story

The deterministic seed includes:

- three fictional retailers: Aurora Market, Kide Foods, and Sisu Grocer;
- 25 stores across Helsinki, Tampere, Turku, and Oulu;
- six NorthPeak SKUs and 12 fictional competitor products;
- 90 days and more than 300 store visits;
- product targets, facings, detections, completed scans, and persistent issues;
- stronger NorthPeak Mango performance in Helsinki;
- repeated NorthPeak Zero availability problems in Tampere;
- retailer-level compliance differences;
- recurring target-facing misses;
- increasing competitor shelf share during the final month;
- a deterministic Tampere route and verification-resolution story.

The random generator uses a fixed seed and the history uses a fixed time anchor, so reseeding produces a predictable portfolio demo.

## Problems solved along the way

| Problem                            | Risk                                                        | Resolution                                                                                              |
| ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Untrusted model output             | Malformed JSON or invented SKUs could become database state | Provider schema plus Zod parsing, strict limits, normalization, catalog-only matching, and transactions |
| Slow image analysis                | Waiting for Gemini would hold the upload request open       | Return 201 QUEUED, persist a job, and process it in a separate worker                                   |
| Duplicate worker execution         | Two workers could process the same scan                     | Atomic row locking, terminal-state guards, and idempotent transactions                                  |
| File-extension spoofing            | A renamed non-image could enter the pipeline                | Validate byte limit, declared MIME, and detected binary signature                                       |
| Orphaned uploads                   | Storage could succeed while the database transaction fails  | Remove the stored object when scan creation fails                                                       |
| AI-created catalog drift           | Slight name changes could create duplicate products         | Match existing SKU, names, and aliases; preserve uncertainty explicitly                                 |
| Issue explosion                    | Every weak scan could create another open issue             | Deduplicate store/product/type issues and increment persistence fields                                  |
| Opaque prioritization              | A high score without reasons is difficult to trust          | Return every weighted component and deterministic reasons                                               |
| Too many small issues at one store | Unlimited sums would bias priority                          | Highest score plus discounted second and third contributions                                            |
| High-value but impractical routes  | Pure priority can waste the day in travel                   | Select by opportunity per travel-plus-service minute and optimize order                                 |
| False resolution                   | A model could claim the shelf was fixed                     | Application rules compare validated observations with configured targets                                |
| Cloud-only development             | External APIs make tests and demos fragile                  | Mock analysis, local storage, and Haversine routing are first-class                                     |

## Tradeoffs and what I would do next

| Decision                             | Why                                                  | Tradeoff / next step                                                      |
| ------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| PostgreSQL-backed queue              | Durable, transactional, and simple for this workload | Move high-volume ingestion to a managed queue only when justified         |
| Modular monolith                     | Keeps related transactions cohesive                  | Extract services only after real scaling or ownership boundaries appear   |
| Haversine routing                    | Deterministic, offline, free, and testable           | Add a road-network matrix for traffic, ferries, and turn-aware travel     |
| Greedy selection plus 2-opt          | Explainable and sufficient for about 25 stores       | Use an OR solver for multiple reps, hours, skills, and larger fleets      |
| Additive opportunity score           | Components are transparent and testable              | Calibrate weights with real field outcomes and version the policy         |
| Gemini structured output             | Demonstrates safe multimodal integration             | Add labeled evaluation, confidence calibration, and human review          |
| Polling scan status                  | Straightforward at current volume                    | Use server events if update frequency makes polling costly                |
| No authentication in portfolio scope | Keeps focus on retail execution                      | Add tenant isolation, RBAC, assignment, and audit identity for production |

## Repository layout

```text
apps/
  api/                  Fastify API, worker, analyzers, and domain services
  web/                  React/Vite dashboard, maps, scan views, and field mode
packages/
  shared/               Zod contracts, API types, and analytics formulas
prisma/
  migrations/           Committed PostgreSQL migrations
  schema.prisma         Relational model, indexes, constraints, and enums
  seed.ts               Deterministic fictional retail history
deploy/
  gcp/                  Cloud Build and Cloud Run worker-pool configuration
.github/workflows/      CI quality gates
docker-compose.yml      PostgreSQL, migration/seed, API, worker, and Nginx web
```

## Run it locally

### Prerequisites

- Node.js 20+; Node.js 22 is recommended and used in CI/Docker
- npm 10+
- PostgreSQL 15+ for native development, or Docker Desktop with Docker Compose

### Full Docker stack

Mock analysis is the default, so the complete product works without Gemini credentials:

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

Open:

```text
http://localhost:8080
```

Docker Compose starts PostgreSQL, a one-shot migration/seed service, the Fastify API, background worker, and Nginx frontend. Uploaded images use a shared named volume.

Useful checks:

```powershell
docker compose ps
Invoke-WebRequest -UseBasicParsing http://localhost:8080
Invoke-WebRequest -UseBasicParsing http://localhost:8080/api/dashboard/summary
```

### Native development

Start PostgreSQL locally, then:

```powershell
Copy-Item .env.example .env
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Vite runs at http://localhost:5173, the API listens on http://localhost:4000, and the root development command also starts the worker.

## Mock and Gemini analysis

### Reliable local and demo mode

```env
SHELF_ANALYZER=mock
```

Mock mode is deterministic, requires no network, and is used by automated tests. Route-linked verification scans return target-compliant observations so the full before/after workflow remains demonstrable.

### Real Gemini mode

Set server-side values in .env:

```env
SHELF_ANALYZER=gemini
GEMINI_API_KEY=your-rotated-key
GEMINI_MODEL=gemini-3.6-flash
```

Then rebuild the API and worker:

```powershell
docker compose up -d --build api worker web
docker compose logs -f worker
```

GEMINI_API_KEY is read only by the API/worker environment. It is never exposed through a Vite variable or sent to the browser. Automated tests never call Gemini.

Gemini analysis is experimental. It demonstrates a safe integration pipeline, not production-grade retail SKU recognition. A production system would require controlled capture, retailer-specific planograms, specialized models, labeled datasets, formal evaluation, confidence calibration, human review, and monitoring.

## Environment variables

| Variable         | Purpose                                                                 |
| ---------------- | ----------------------------------------------------------------------- |
| DATABASE_URL     | PostgreSQL connection used by Prisma, API, worker, migrations, and seed |
| PORT / HOST      | Fastify listener configuration                                          |
| CORS_ORIGIN      | Comma-separated allowed frontend origins                                |
| VITE_API_URL     | Browser-visible API base URL; never place secrets here                  |
| SHELF_ANALYZER   | Selects mock or gemini                                                  |
| GEMINI_API_KEY   | Server/worker-only Gemini credential                                    |
| GEMINI_MODEL     | Model identifier used by the analyzer                                   |
| STORAGE_PROVIDER | Selects local or gcs                                                    |
| UPLOAD_DIR       | Local image-storage root                                                |
| GCS_BUCKET       | Private Cloud Storage bucket used in GCS mode                           |
| MAX_UPLOAD_BYTES | Maximum upload size; defaults to 8 MiB                                  |
| WORKER_POLL_MS   | Delay between worker claim attempts                                     |

Copy .env.example to .env. Never commit .env, API keys, service-account files, or database credentials.

## Database reset and deterministic seed

For native development:

```powershell
npm run db:migrate
npm run db:seed
```

For a completely clean Docker demo:

```powershell
docker compose down -v
docker compose up -d --build
```

docker compose down -v removes the local Docker database and uploaded-image volumes. It is intentionally destructive to local demo data.

## Verification

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

The latest local handoff passed:

- ESLint with zero warnings;
- Prettier verification;
- strict TypeScript checks across shared, API, and web workspaces;
- 31 unit, integration, and frontend tests;
- complete shared/API/web production builds;
- a production Docker web-image build;
- HTTP 200 from the Docker application and proxied dashboard API.

Tests emphasize behavior rather than broad snapshots: analytics formulas, request filters, REST errors, upload/status APIs, Gemini-output validation, product matching, issue rules and deduplication, queue idempotency, opportunity scoring, route constraints, verified resolution, API-client serialization, and important UI states.

GitHub Actions runs Prisma generation, lint, typecheck, tests, and production builds on pushes to main and pull requests.

## Reliability and security posture

- Request bodies, parameters, and filters are parsed with Zod before domain services use them.
- Uploads enforce size limits, supported declared MIME types, and detected binary signatures.
- User-provided filenames are never used; storage keys are generated UUIDs.
- Local storage rejects unsafe keys and verifies resolved paths stay inside the upload root.
- GCS writes use private objects and generation preconditions.
- Gemini credentials, prompts, raw errors, and full responses are not returned to the frontend.
- Model output is independently validated and cannot create catalog products.
- Raw SQL uses tagged parameter binding instead of unsafe string interpolation.
- Scan creation, observation writes, issue updates, and route lifecycle changes use transactions.
- Job claiming prevents concurrent ownership and terminal jobs are idempotent.
- Safe errors reach the UI; internal provider and database details remain in structured logs.
- CORS is configured from environment values rather than a permissive wildcard.

Authentication and tenant authorization are intentionally outside the portfolio scope and are listed as limitations rather than implied protections.

## Google Cloud deployment

ShelfIQ is deployed in `europe-north1` using the same provider boundaries exercised locally. The deployment is not a static screenshot or an architecture proposal: the browser, API, database, object storage, background worker, migration path, secrets, and container delivery pipeline are live.

### Cloud topology

```mermaid
flowchart LR
  Browser[Firebase Hosting<br/>React / Vite] --> API[Cloud Run service<br/>Fastify API]
  API --> SQL[(Cloud SQL<br/>PostgreSQL 17)]
  API --> GCS[(Private Cloud Storage<br/>shelf images)]
  Worker[Cloud Run worker pool<br/>queue consumer] --> SQL
  Worker --> GCS
  Worker --> Gemini[Gemini API]
  Secrets[Secret Manager] -. runtime injection .-> API
  Secrets -. runtime injection .-> Worker
  Build[Cloud Build] --> Registry[Artifact Registry]
  Registry --> API
  Registry --> Worker
  Registry --> Jobs[Migration + seed jobs]
  Jobs --> SQL
```

| Resource              | Deployment decision                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| Firebase Hosting      | Global HTTPS frontend, SPA fallback, and immutable caching for versioned assets                               |
| Cloud Run API         | Public Fastify service with zero minimum instances and a one-instance ceiling for the demo                    |
| Cloud Run worker pool | One continuous queue consumer so uploaded scans progress without an incoming HTTP request                     |
| Cloud SQL             | PostgreSQL 17 over the managed `/cloudsql` Unix socket; application credentials never enter source control    |
| Cloud Storage         | Uniform bucket-level access, public access prevention, private UUID object keys, and generation preconditions |
| Secret Manager        | Separately versioned `DATABASE_URL` and `GEMINI_API_KEY`, injected only into server-side runtimes             |
| Artifact Registry     | Region-local immutable API/worker image                                                                       |
| Cloud Build           | Dedicated build identity with scoped source-read, repository-write, and log-write permissions                 |
| Cloud Run Jobs        | Explicit migrations before rollout; destructive synthetic seed only for a new disposable demo database        |
| Cost controls         | Shared-core database, API max-instance limit, no HA replica, no automatic storage growth, and budget alerts   |

One Docker image serves four roles: API, worker, migration job, and seed job. That removes image drift between schema changes and runtime code. Deployments never run `prisma migrate dev`; committed migrations execute through an explicit Cloud Run Job before the API revision receives traffic.

### Verified live path

The deployed system was checked at each boundary:

1. Cloud Build compiled and pushed the production image to Artifact Registry.
2. The migration job applied all committed Prisma migrations.
3. The one-time seed job loaded the deterministic fictional retail history.
4. `GET /health` and `GET /api/dashboard/summary` returned HTTP 200 from Cloud Run.
5. The worker pool reported `Ready=True` with the same image as the API.
6. Firebase Hosting and a nested SPA route both returned HTTP 200.
7. A browser-origin API request returned the explicit Firebase `Access-Control-Allow-Origin` value.

The remaining provider-specific check is a real shelf-photo upload. That single workflow validates the Gemini credential, image interpretation, queue lifecycle, controlled matching, issue recalculation, and persisted evidence together.

### Deployment architecture

```text
Firebase Hosting ──> Cloud Run API ──> Cloud SQL for PostgreSQL
                           │
                           ├─────────> private Cloud Storage bucket
                           │
Cloud Run worker pool ─────┘
          │
          └───────────────> Gemini API

Secret Manager: DATABASE_URL / GEMINI_API_KEY
Artifact Registry + Cloud Build: container delivery
```

The live environment uses the architecture above. The following sequence documents how to reproduce it in another project; resource sizes are demo choices, not production defaults.

### Reproduce the deployment

Replace uppercase placeholders:

```bash
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com sqladmin.googleapis.com storage.googleapis.com secretmanager.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com firebase.googleapis.com firebasehosting.googleapis.com
gcloud artifacts repositories create shelfiq --repository-format=docker --location=europe-north1
gcloud storage buckets create gs://PROJECT_ID-shelfiq-images --location=europe-north1 --uniform-bucket-level-access --public-access-prevention
gcloud sql instances create shelfiq-db --database-version=POSTGRES_17 --edition=enterprise --tier=db-f1-micro --region=europe-north1 --availability-type=zonal --storage-size=10GB --no-storage-auto-increase --no-backup
gcloud sql databases create shelfiq --instance=shelfiq-db
gcloud sql users create shelfiq --instance=shelfiq-db --password=STRONG_PASSWORD
```

Create a narrowly scoped runtime service account with Cloud SQL Client, Storage Object User on the image bucket, and Secret Manager Secret Accessor. Store `DATABASE_URL` and `GEMINI_API_KEY` as separately versioned secrets. The Prisma URL must use the Cloud SQL Unix socket:

```text
postgresql://USER:ENCODED_PASSWORD@localhost/shelfiq?host=/cloudsql/PROJECT_ID:europe-north1:shelfiq-db&schema=public&connection_limit=3
```

Do not download a service-account key. Cloud Run uses its attached service identity, and secret versions should be pinned in each revision instead of resolved implicitly.

### Build, migrate, and deploy

The checked-in Cloud Build configuration publishes one image for every server-side role. The live project uses a dedicated build identity rather than the default Compute Engine identity.

```bash
gcloud builds submit --config deploy/gcp/cloudbuild-api.yaml --substitutions _REGION=europe-north1,_REPOSITORY=shelfiq,_TAG=COMMIT_SHA
```

Run committed migrations as a Cloud Run Job before the new API receives traffic:

```bash
gcloud run jobs deploy shelfiq-migrate --image IMAGE_URL --region europe-north1 --command npm --args run,db:migrate:deploy --set-secrets DATABASE_URL=shelfiq-database-url:DB_VERSION --set-cloudsql-instances PROJECT_ID:europe-north1:shelfiq-db --service-account shelfiq-runtime@PROJECT_ID.iam.gserviceaccount.com --max-retries 0
gcloud run jobs execute shelfiq-migrate --region europe-north1 --wait
```

The seed runs as a separate job because it deletes existing business data before rebuilding the deterministic demo. Execute it once for a new demo database; never attach it to normal releases.

```bash
gcloud run jobs deploy shelfiq-seed --image IMAGE_URL --region europe-north1 --command npm --args run,db:seed --set-secrets DATABASE_URL=shelfiq-database-url:DB_VERSION --set-cloudsql-instances PROJECT_ID:europe-north1:shelfiq-db --service-account shelfiq-runtime@PROJECT_ID.iam.gserviceaccount.com --max-retries 0
gcloud run jobs execute shelfiq-seed --region europe-north1 --wait
```

Deploy the API with Cloud SQL, GCS, and Secret Manager configuration:

```bash
gcloud run deploy shelfiq-api --image IMAGE_URL --region europe-north1 --allow-unauthenticated --set-cloudsql-instances PROJECT_ID:europe-north1:shelfiq-db --service-account shelfiq-runtime@PROJECT_ID.iam.gserviceaccount.com --set-env-vars SHELF_ANALYZER=gemini,GEMINI_MODEL=gemini-3.6-flash,STORAGE_PROVIDER=gcs,GCS_BUCKET=PROJECT_ID-shelfiq-images,CORS_ORIGIN=https://PROJECT_ID.web.app --set-secrets DATABASE_URL=shelfiq-database-url:DB_VERSION,GEMINI_API_KEY=shelfiq-gemini-api-key:GEMINI_VERSION --min 0 --max 1 --cpu 1 --memory 512Mi
```

Deploy the queue consumer from the same image. Worker pools do not expose an HTTP endpoint; one manually scaled instance continuously claims PostgreSQL jobs.

```bash
gcloud run worker-pools deploy shelfiq-worker --image IMAGE_URL --region europe-north1 --instances 1 --set-cloudsql-instances PROJECT_ID:europe-north1:shelfiq-db --service-account shelfiq-runtime@PROJECT_ID.iam.gserviceaccount.com --set-env-vars SHELF_ANALYZER=gemini,GEMINI_MODEL=gemini-3.6-flash,STORAGE_PROVIDER=gcs,GCS_BUCKET=PROJECT_ID-shelfiq-images,WORKER_ID=cloud-run-worker,WORKER_POLL_MS=2000 --set-secrets DATABASE_URL=shelfiq-database-url:DB_VERSION,GEMINI_API_KEY=shelfiq-gemini-api-key:GEMINI_VERSION --command node --args apps/api/dist/worker.js --cpu 1 --memory 512Mi
```

Build the frontend after the API URL is known:

```bash
API_URL="$(gcloud run services describe shelfiq-api --region europe-north1 --format='value(status.url)')"
VITE_API_URL="${API_URL}/api" npm run build -w @shelfiq/web
npx firebase-tools deploy --only hosting --project PROJECT_ID
```

Verify the release rather than treating successful deploy commands as proof:

```bash
curl "${API_URL}/health"
curl "${API_URL}/api/dashboard/summary"
curl -I "https://PROJECT_ID.web.app"
gcloud run worker-pools describe shelfiq-worker --region europe-north1
```

### Demo deployment versus production

The live environment proves the architecture and delivery path, but its cost-saving choices are explicit. The database is single-zone with backups disabled, the worker has one manually scaled instance, and the public API has no authentication. A production rollout should add tenant isolation and RBAC, enable and test database backups, use private connectivity where required, define image retention and deletion policies, add queue-depth and retry alerts, and evaluate autoscaling or a managed event queue as volume grows.

## Known limitations

- No authentication, authorization, field-rep assignment, or organization isolation.
- Haversine distance does not understand roads, traffic, ferries, opening hours, or live location.
- Route optimization models one representative at a time, not a multi-vehicle fleet.
- Store and product priority weights are seeded rather than admin-managed.
- PostgreSQL polling is suitable for this workload, not high-throughput CV ingestion.
- Gemini performance varies with image quality and has no formal accuracy claim here.
- There is no labeled SKU benchmark, human-review queue, or model-monitoring dashboard.
- The demo models shelf facings and execution targets, not financial impact.
- The live GCP environment is a public, cost-conscious portfolio deployment, not a production tenant boundary.

## Production readiness checklist

- [ ] Add authentication, organization isolation, RBAC, and route assignment.
- [ ] Calibrate opportunity weights against field outcomes and version the scoring policy.
- [ ] Add road-network routing and a multi-representative solver where required.
- [ ] Add labeled image evaluation, confidence calibration, and human review.
- [ ] Add end-to-end browser coverage for upload, route start, verification, and resolution.
- [ ] Configure managed PostgreSQL backups, monitoring, and tested restores.
- [x] Run migrations as an explicit deployment job before application rollout.
- [x] Use attached service identities and Secret Manager instead of downloaded credential files.
- [ ] Add structured-log sinks, error monitoring, queue-depth alerts, and retry alerts.
- [ ] Define image retention, privacy, and deletion policies before real store photos.

---

ShelfIQ demonstrates React, TypeScript, Node.js, PostgreSQL, SQL, REST APIs, data visualization, maps, background processing, third-party AI integration, Docker, testing, CI/CD, Google Cloud architecture, and product thinking as one coherent workflow: **observe, prioritize, act, verify**.
