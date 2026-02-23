Response Ledger

Complaint Governance Infrastructure for Fintech Support Operations

Product Identity

Response Ledger is a Zendesk integrated complaint governance system that reduces first response time by enforcing structured, explainable, stateful complaint prioritization.

It does not replace Zendesk.

It enforces decision discipline, SLA accountability, and override governance on top of existing support workflows.

Primary KPI: First response time reduction.

Core Design Principles

AI influences priority.
Deterministic guardrails enforce authority.
All scoring decisions are logged immutably.
Override requires justification.
Downgrade requires supervisor approval.
Reprioritization is event driven.
Historical state influences scoring through bounded multipliers only.

No opaque adaptive drift.
No uncontrolled automation.

High Level Architecture
Integration Layer

Zendesk webhook ingestion endpoint
Zendesk API client
Scheduled reconciliation job (every 5 minutes)
Retry with exponential backoff (tenacity, max 5 retries)

Webhook receives ticket events.
Background worker performs scoring and updates.

Async Processing

Celery task queue
Redis broker
Idempotent tasks
Retry and backoff logic

Webhook must respond quickly (returns 202 Accepted).
All scoring runs asynchronously.

Scoring Engine

Priority Score equals:

Base rule weight (6 deterministic rules, policy-weighted)
plus AI bounded adjustment (capped +/- 0.3)
plus state multipliers (max 1.5x)
then apply guardrail overrides

Guardrails prevent automatic downgrade of critical tickets and enforce financial thresholds.

Score-to-priority mapping:
  0.75+ = critical
  0.50+ = high
  0.25+ = medium
  below  = low

Every scoring event stores:

Ticket id
Policy version id
Rule contribution breakdown
AI contribution breakdown
State multipliers
Guardrail applied (boolean + reason)
Final score
Timestamp

State Engine

Rolling 30 day complaint history
Exponential decay beyond window (half-life 15 days)
Customer state and system state tracked separately

State influences scoring only through defined multipliers.

Governance Module

Override request workflow
Structured justification required (minimum 10 characters)
Upgrade = applied immediately
Downgrade = requires supervisor approval (pending state)
Policy weight configuration panel
Policy version tracking (only one active at a time)
Immutable audit log (all governance actions)

SLA Monitoring

Track first response time per priority level:
  Critical: 30 minutes
  High: 120 minutes
  Medium: 480 minutes
  Low: 1440 minutes

Pre-breach warning at 75% of SLA target.
Expose metrics to dashboard.

Dashboard

Live priority heatmap
SLA breach alerts
Override activity feed
Policy configuration panel
Decision log explorer
Ticket conversation thread (fetched from Zendesk, not stored)
Aggregate operational metrics

Operational command center, not passive analytics.

Ticket Reply System

Agents can reply to tickets from Response Ledger dashboard
Two reply types:
  Public reply: visible to customer
  Internal note: visible to agents only
Reply composer with optional status change
Supports status transitions: open → pending → solved → closed
Zendesk API integration with retry logic
Conversation history loads on-demand (not persisted)
Reply operation does not affect scoring logic

Technology Stack

Backend
Python 3.11+
FastAPI
Pydantic v2
SQLAlchemy (async)
Celery
Redis
SQLite development (aiosqlite)
PostgreSQL production

Infrastructure
Docker
docker-compose (api + worker + beat + redis)
AWS ready

Environment Configuration

Loaded from .env via pydantic-settings:

OPENAI_API_KEY
ZENDESK_SUBDOMAIN
ZENDESK_EMAIL
ZENDESK_API_TOKEN

If JWT_SECRET is missing, generate secure random 64 byte hex string at startup and log warning.

If DATABASE_URL is missing, default to sqlite+aiosqlite:///./response_ledger.db

No hardcoded credentials.

Repository Structure

response-ledger/
  backend/
    src/response_ledger/
      api/
        routes/ (webhooks, tickets, overrides, policies, sla, dashboard)
        schemas.py
        dependencies.py
      scoring/
        rules.py
        guardrails.py
        engine.py
      ai/
        classifier.py
      state/
        engine.py
      governance/
        overrides.py
        policies.py
      integration/
        zendesk_client.py
      sla/
        monitor.py
      tasks/
        celery_app.py
        scoring.py
      logging/
        structured.py
      models/
        database.py (7 tables)
      config/
        settings.py
      main.py
    tests/
      conftest.py
      test_scoring/ (test_rules.py, test_guardrails.py, test_engine.py)
      test_ai/ (test_classifier.py)
      test_state/ (test_engine.py)
      test_governance/ (test_overrides.py)
      test_sla/ (test_monitor.py)
      test_integration/ (test_zendesk_client.py)
      test_api/ (test_routes.py)
    pyproject.toml
    Dockerfile
    .pre-commit-config.yaml
    .env
    .env.example
  infra/
    docker-compose.yml
    github-actions/ci.yml
  docs/
    api-contract.yaml

Software Hygiene

Mandatory:

black (line-length 100)
ruff (py311 target, 11 rule categories)
mypy --strict (with pydantic plugin)
pytest (asyncio_mode auto, --cov-fail-under=80)
pyproject.toml (all tool configuration)
pre commit hooks (black, ruff, mypy, pytest)
GitHub Actions CI (format, lint, typecheck, test+coverage)

Fail CI on formatting, lint, type check, test, or coverage failure.
Minimum 80 percent coverage.

Roadmap

V1 (Delivered)
Zendesk integration
Async scoring
Stateful multipliers
Override governance
SLA monitoring
Policy configuration panel
17 API endpoints
80+ test cases

V2 (Delivered)
Frontend (Next.js 16 + TypeScript 5.9 + Tailwind CSS 4 + React Query 5)
Zendesk-style dashboard layout
9 pages (landing, login, dashboard, tickets, ticket detail, overrides, policies, SLA, logs)
10 reusable UI components with Storybook stories
Service layer + React Query hooks architecture
JWT cookie authentication with route protection
ESLint flat config (0 errors), TypeScript strict (0 errors)

V2.1 (Delivered)
Live Zendesk webhook integration (end-to-end verified)
ngrok tunnel for local development
Payload normalization for Zendesk trigger format
Celery/Redis fallback for dev mode (synchronous scoring)
AuthGuard SSR hydration fix
Real Zendesk ticket scored: "I was charged twice" → medium priority (0.39)

V2.2 (Delivered)
Ticket description persisted from Zendesk webhook payload
Ticket detail shows email body (description) with fallback to conversation
Sender name and time sent displayed in ticket detail view
Zendesk trigger updated to include ticket_description
Conversation author name resolution via Zendesk Users API
SQLite migration for existing databases

V3
Multi tenant support
Advanced analytics
Social escalation monitoring
Additional helpdesk integrations

---

## Implementation Status: COMPLETE

**Status:** Fully Delivered
**Date:** February 12, 2026
**Server:** Running on http://localhost:8000

### Quick Start

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
uvicorn response_ledger.main:app --host 0.0.0.0 --port 8000 --reload
```

### Browser Access

Backend API:    http://localhost:8000/docs (Swagger UI)
Frontend App:   http://localhost:3000
Login email:    responseledger@zendesk.com
Health check:   http://localhost:8000/health

### All 18 Endpoints Verified

POST /api/v1/auth/login
GET  /health
POST /api/v1/webhooks/zendesk
GET  /api/v1/tickets
GET  /api/v1/tickets/{ticket_id}
GET  /api/v1/tickets/{ticket_id}/scoring-events
GET  /api/v1/tickets/{ticket_id}/conversation (fetch Zendesk thread)
POST /api/v1/tickets/{ticket_id}/reply (post reply + optional status change)
POST /api/v1/tickets/{ticket_id}/rescore
POST /api/v1/overrides
GET  /api/v1/overrides
POST /api/v1/overrides/{override_id}/approve
POST /api/v1/overrides/{override_id}/reject
GET  /api/v1/policies
POST /api/v1/policies
POST /api/v1/policies/{policy_id}/activate
GET  /api/v1/sla/status
GET  /api/v1/sla/breaches
GET  /api/v1/dashboard/priority-heatmap
GET  /api/v1/dashboard/override-feed
GET  /api/v1/dashboard/decision-log
GET  /api/v1/dashboard/metrics

---

## Frontend Implementation Status: COMPLETE

**Status:** Fully Delivered
**Date:** February 12, 2026
**Stack:** Next.js 16 | React 19 | TypeScript 5.9 | Tailwind CSS 4 | React Query 5 | Storybook 10

### Frontend Quick Start

```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
```

**App:** http://localhost:3000
**Storybook:** npm run storybook (http://localhost:6006)

### Frontend Structure

```
frontend/src/
  app/                   Next.js App Router (10 routes)
    (dashboard)/         Route group with AuthGuard + Sidebar + TopBar
      dashboard/         Metric cards, priority heatmap, ticket table
      tickets/           Paginated list + [ticketId] split detail view
      overrides/         Supervisor approve/reject workflow
      policies/          Editable weight table + create modal
      sla/               SLA compliance monitor + breach table
      logs/              Decision log explorer with filtering
    login/               Zendesk email authentication
    page.tsx             Landing page
  components/
    ui/                  Button, Card, Table, Badge, Modal, Drawer, Input, Select, Tabs, Spinner
    layout/              Sidebar, TopBar, AuthGuard
    features/            MetricCard, ScoringBreakdown, OverrideForm
  hooks/                 useTickets, useOverrides, usePolicies, useSla, useDashboard
  services/              authService, ticketService, overrideService, policyService, slaService, dashboardService
  providers/             AuthProvider (JWT cookies), QueryProvider (React Query)
  lib/                   apiClient (Axios + JWT interceptor), queryClient
  types/                 Full TypeScript types aligned with backend Pydantic schemas
  styles/                Design tokens (Modern Fintech palette) via Tailwind v4 @theme
```

### Frontend Quality Gates

| Check | Command | Result |
|---|---|---|
| ESLint | npm run lint | 0 errors, 0 warnings |
| TypeScript strict | npm run type-check | 0 errors |
| Production build | npm run build | 10 routes compiled |
| Storybook | npm run storybook | 10 component stories |

### Running Full Stack

```bash
# Terminal 1: Backend API (port 8000)
cd backend && .venv/Scripts/activate
uvicorn response_ledger.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: Frontend (port 3000)
cd frontend && npm run dev
```

---

## Live Zendesk Integration: VERIFIED

**Date:** February 12, 2026
**Status:** End-to-end webhook flow tested with real Zendesk instance

### How It Works

1. Customer sends email to `support@responseledger.zendesk.com`
2. Zendesk creates ticket and fires trigger
3. Trigger sends webhook (JSON with ticket placeholders) to ngrok URL
4. ngrok routes to local backend at localhost:8000
5. Backend normalizes payload, runs scoring pipeline (rules + OpenAI + state + guardrails)
6. Scored ticket persisted to database with full audit trail
7. Ticket visible in frontend dashboard at localhost:3000

### Zendesk Trigger JSON Template

```json
{
  "ticket_id": "{{ticket.id}}",
  "event_type": "ticket.created",
  "ticket_subject": "{{ticket.title}}",
  "ticket_description": "{{ticket.description}}",
  "ticket_tags": "{{ticket.tags}}",
  "customer_id": "{{ticket.requester.id}}",
  "requester_id": "{{ticket.requester.id}}"
}
```

### Key Technical Decisions

- **Dev mode**: Scoring runs synchronously (no Celery/Redis required)
- **Payload normalization**: Handles Zendesk's empty string tags, various field name formats
- **Raw body logging**: Webhook logs raw JSON before parsing for debugging
- **ngrok**: Free tier tunnel for exposing localhost to Zendesk webhooks

### Verified Scoring Results

| Ticket | Subject | Priority | Score |
|---|---|---|---|
| #5 (Zendesk) | Charged twice for subscription | medium | 0.39 |
| #12345 (test) | Billing dispute | high | 0.74 |
| #12346 (test) | Account locked | high | 0.52 |
| #12347 (test) | Regulatory compliance | medium | 0.48 |
| #12348 (test) | Minor UI glitch | low | 0.00 |

---

## Session 2: Conversation & Detail View Enhancements

**Date:** February 12, 2026

### Changes Made

1. **Ticket subject now persisted** — Added `subject` column to Ticket model; webhook scoring task stores subject from Zendesk payload
2. **Ticket detail page enhanced** — Shows subject prominently above ticket info, displays requester name/ID
3. **Ticket list shows subjects** — Added Subject column to the ticket list table
4. **Zendesk API authentication fixed** — Changed `ZENDESK_EMAIL` from support address to admin login (`umunnaprecious2@gmail.com`) to resolve 401 Unauthorized on API calls
5. **Conversation thread working** — Fetches comments from Zendesk API, resolves author IDs to display names via Zendesk Users API
6. **Author ID type handling** — Zendesk returns author_id as integer; added string cast for Pydantic validation
7. **Author name resolution** — New `get_user()` method in ZendeskClient resolves author IDs to human-readable names

### Conversation Flow

```
Frontend clicks "Conversation" tab
  → GET /api/v1/tickets/{id}/conversation
    → Backend verifies ticket exists locally
    → Fetches comments from Zendesk API (GET /api/v2/tickets/{id}/comments.json)
    → Resolves unique author_ids via Zendesk Users API (GET /api/v2/users/{id}.json)
    → Returns messages with author names, body, timestamps
  → ConversationThread component renders messages with color-coded public/internal badges
```

### Verified Result

- Ticket #5 conversation shows: **Author:** Precious Ogechi Umunna, **Body:** "Good day, I realized a duplicate charge on my credit card statement..."
- Author name resolved from Zendesk user ID 43781534984977

---

## Session 3: Description, Sender Info & Ticket Detail Enhancements

**Date:** February 12, 2026

### Changes Made

1. **Ticket description now persisted** -- Added `description` column to Ticket model (`Text, nullable=True`); webhook scoring task stores description from Zendesk payload; backfills on rescore if previously missing
2. **Ticket detail shows email body** -- Description displayed prominently below subject; falls back to first conversation message body for tickets created before the field was added
3. **Sender name displayed** -- "From" field shows the resolved author name from Zendesk Users API (not the numeric ID)
4. **Time sent displayed** -- "Sent" field shows the first message's creation timestamp in locale format
5. **Requester field enhanced** -- Prefers conversation author name over customer_id/requester_id
6. **Zendesk trigger updated** -- Added `"ticket_description": "{{ticket.description}}"` to the trigger JSON template via Zendesk Triggers API
7. **SQLite migration applied** -- Ran `ALTER TABLE tickets ADD COLUMN description TEXT` for existing database (SQLAlchemy `create_all` does not add columns to existing tables)
8. **TypeScript types aligned** -- Added `description: string | null` to `TicketDetail` interface

### Ticket Detail View Layout (Updated)

```
+---------------------------------------+
| Subject: I was charged twice...       |
+---------------------------------------+
| Description: Good day, I realized...  |
+---------------------------------------+
| From: Precious Ogechi Umunna          |
| Sent: 2/12/2026, 3:45:00 PM          |
+---------------------------------------+
| Ticket ID  |  Status                  |
| Priority   |  Score                   |
| Requester  |  SLA Status              |
| Created    |                          |
+---------------------------------------+
```

### Files Modified

- `backend/src/response_ledger/models/database.py` -- Added description column
- `backend/src/response_ledger/api/schemas.py` -- Added description to TicketDetail
- `backend/src/response_ledger/tasks/scoring.py` -- Added description parameter flow
- `backend/src/response_ledger/api/routes/webhooks.py` -- Added description normalization
- `backend/src/response_ledger/api/routes/tickets.py` -- Returns description in response
- `frontend/src/types/index.ts` -- Added description to TicketDetail interface
- `frontend/src/app/(dashboard)/tickets/[ticketId]/page.tsx` -- Shows description, sender name, time sent

---

## UI/UX Polish: In Progress

**Status:** Engineering-focused foundation complete. Visual polish incoming.

### Current State
- ✅ All 18 API endpoints fully operational
- ✅ Frontend routing, authentication, and state management working end-to-end
- ✅ Real Zendesk integration verified
- ✅ Complete feature set operational (scoring, overrides, SLA monitoring, conversation threads, policy configuration)
- 🎨 UI/UX refinement: In progress

### Next Phase
V2.2 is focused on **visual polish and user experience**:
- Design refinements across all 10 pages
- Enhanced component styling and interaction patterns
- Improved typography and color hierarchy
- Responsive design optimizations
- Loading states and micro-interactions
- Accessibility improvements (WCAG A compliance)
- User feedback and visual hierarchy polish

**ETA:** Updated UI/UX deployment tomorrow

### Philosophy
Response Ledger was built as *infrastructure first*—focus on correctness, reliability, and governance. UI polish follows naturally once the foundation is rock-solid. The system does real work; now it will do it beautifully.
