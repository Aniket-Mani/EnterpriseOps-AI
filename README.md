<div align="center">

# EnterpriseOps AI

### Investigate operational work with a coordinated, auditable agent workflow.

React · FastAPI · LangGraph · PostgreSQL · Gemini

[Interface](#interface) · [Architecture](#architecture) · [Quick start](#quick-start) · [API](#api-reference) · [Data](#transaction-data)

</div>

EnterpriseOps AI is a local operations workspace for reviewing order and sales records, checking inventory data, and running structured investigations. Task plans and findings are persisted so operators can review what ran and why.

## Interface

<details>
<summary>Open the UI gallery</summary>

<p align="center">
  <img src="frontend/public/ui/overview.png" alt="Operations overview dashboard" width="49%" loading="lazy" decoding="async">
  <img src="frontend/public/ui/orders.png" alt="Orders and transaction history" width="49%" loading="lazy" decoding="async">
</p>
<p align="center">
  <img src="frontend/public/ui/agent-team.png" alt="Agent role directory and recent runs" width="88%" loading="lazy" decoding="async">
</p>

</details>

The workspace includes an operations overview, task runs and reports, approvals, audit history, order search, product sales, inventory records, and an agent role directory. The interface supports light and dark themes and adapts to narrow screens.

### Workspace capabilities

| Area | What you can do |
| --- | --- |
| **Overview** | See API connectivity, task activity, pending approvals, recent runs, and links into active work. |
| **Task runs** | Create operational investigations, review status and execution reports, and inspect recorded task context. |
| **Approvals** | Review pending fulfillment recommendations, approve or reject them, and leave a reviewer comment. |
| **Audit log** | Review recorded task and approval events. |
| **Orders** | Search and filter imported order history, inspect line items, units, totals, country, and date. |
| **Inventory** | Review on-hand, reserved, available, and reorder-level quantities by warehouse. |
| **Agent team** | Browse specialist responsibilities and start a task related to an operational area. |
| **Reports** | Explore task outcomes and activity summaries from available workspace records. |
| **Settings** | Adjust local workspace preferences, including appearance. |

Order and product pages query persisted sales records. Inventory queries warehouse stock records separately; sales history is never presented as current stock.

## What happens when a task runs

An operator submits an objective and optional structured context. The API validates the request, the orchestrator creates a bounded execution plan, and LangGraph runs the listed specialists in dependency order. The final report and execution records are saved to PostgreSQL and returned to the frontend.

```mermaid
flowchart LR
    U[Operator] --> UI[React workspace]
    UI --> API[FastAPI task API]
    API --> V[Validate objective and context]
    V --> O[Orchestrator]
    O --> P[Validate execution plan]
    P --> G[LangGraph workflow]
    O -. model-backed planning when needed .-> M[Gemini]
    G --> A[Order · Inventory · Procurement]
    A --> DB[(PostgreSQL records)]
    G --> F[Fulfillment recommendation]
    F --> X[Independent verification]
    X --> H[Human approval when required]
    G --> R[Final report]
    R --> DB
    G -. checkpoints .-> CP[(PostgreSQL checkpoints)]
    R --> UI
```

Common read-only questions, such as product sales summaries and inventory overviews, use deterministic routes. More complex objectives use the Gemini-backed planner. Plans are schema-validated before the graph executes them.

The workflow is built from explicit state, specialist nodes, and conditional routing. It can route a recommendation through verification and create a persisted approval request when the validated plan requires a human decision. PostgreSQL stores task and agent records; graph checkpoints support execution-state persistence. Task creation is synchronous today, so the API response waits for the graph run to finish or reach its approval state.

### Run lifecycle

1. **Validate:** check objective length, priority, context size, order-reference format, and requested SKU quantities.
2. **Plan:** route simple read-only questions deterministically; use the configured Gemini model route for other objectives.
3. **Check the plan:** validate the model-produced plan against the execution-plan schema before a specialist runs.
4. **Investigate:** execute planned order, inventory, or procurement work in dependency order and persist agent activity.
5. **Verify and review:** independently verify fulfillment recommendations; create a pending approval request when required.
6. **Report:** persist task status and findings for the task page, report view, and audit history.

The workflow is bounded: agents read operational records and return findings or recommendations. Approval records a human decision; no agent directly performs fulfillment, purchasing, or inventory changes.

### Agent roles

| Role | Responsibility |
| --- | --- |
| Orchestrator | Routes the objective, creates a plan, and checks its structure. |
| Order | Reads an order and its items, or summarizes attributed sales history. |
| Inventory | Reads recorded warehouse quantities and evaluates SKU requirements. |
| Procurement | Looks for supplier options when inventory shows a shortfall. |
| Fulfillment | Produces an order readiness recommendation from investigation results. |
| Verification | Independently checks fulfillment recommendations against the findings. |

### Execution boundaries

- Agents investigate records and produce recommendations; they do not update orders, inventory, suppliers, or purchase orders.
- Fulfillment recommendations require an exact order reference, verification, and human approval.
- An approval decision is recorded for review. It does not execute the recommendation or resume the workflow.
- Task creation currently runs synchronously in the API request. The graph executes plan steps sequentially; there is no background queue.

## Quick start

### Requirements

- Python 3.11 or newer
- Node.js and npm
- Docker Compose
- A Gemini API key for model-backed planning

### 1. Configure the environment

From the repository root:

```bash
cp .env.example .env
```

Set `GEMINI_API_KEY` in `.env`. The template includes a local PostgreSQL URL and development credentials; change them if your database uses different values.

### 2. Start PostgreSQL and prepare the backend

Run these commands from the repository root:

```bash
docker compose -f infrastructure/docker-compose.yml up -d postgres
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
alembic upgrade head
PYTHONPATH=backend python backend/scripts/seed_dev_user.py
PYTHONPATH=backend python backend/scripts/seed_dev_approver.py
```

The seed scripts create local development identities used by the task and approval endpoints. They do not populate real inventory.

### 3. Load the transaction dataset

To populate orders and product sales from the real UCI dataset, run:

```bash
cd backend
python -m scripts.import_uci_retail
cd ..
```

The importer downloads the source workbook on its first run. It skips cancellations and non-positive adjustment lines, reconciles missing invoice lines on later runs, and preserves existing orders. Use `--limit 100` to import at most 100 new invoices during development.

### 4. Start the API

From the repository root, with `.venv` active:

```bash
uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### 5. Start the frontend

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` and `/health` to the API on port `8000`. The interactive API documentation is available at <http://localhost:8000/docs>.

## API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Check API and database connectivity. |
| `POST` | `/api/tasks` | Create and synchronously execute a task. |
| `GET` | `/api/tasks?offset=0&limit=50` | List recent task records. |
| `GET` | `/api/tasks/{task_id}` | Retrieve a task and its final report. |
| `GET` | `/api/tasks/{task_id}/report` | Retrieve the report only. |
| `GET` | `/api/approvals` | List pending approval requests. |
| `GET` | `/api/approvals/{approval_id}` | Retrieve an approval request. |
| `POST` | `/api/approvals/{approval_id}/decision` | Record an approval or rejection. |
| `GET` | `/api/orders?q=&status=all&offset=0&limit=50` | Search by order number or customer, filter by status, and paginate order records. |
| `GET` | `/api/products?q=&offset=0&limit=100` | Search and paginate product-level sales aggregates. |
| `GET` | `/api/inventory` | Read warehouse stock, including on-hand, reserved, available, and reorder-level quantities. |

The task API returns persisted records. An execution requiring human review can finish in a waiting-for-approval state; its report and approval request are separate resources. Operations data endpoints are read-only.

### Create a task

Objectives must contain 10–2,000 characters. Priority can be `low`, `normal`, `high`, or `critical`. Order investigations accept `ORD-…` and imported `UCI-…` references. Inventory checks can include `required_items` in the context.

```bash
curl -X POST http://localhost:8000/api/tasks \
  -H 'Content-Type: application/json' \
  -d '{
    "objective": "Summarize the products in our historical retail sales",
    "priority": "normal",
    "input_context": {}
  }'
```

Example inventory context:

```json
{
  "required_items": [
    { "sku": "SKU-1001", "quantity": 12 }
  ]
}
```

## Transaction data

Order and product sales pages can use **Online Retail II**, a real two-year UK online retail transaction dataset from the [UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/502/online%2Bretail%2Bii). The source contains 1,067,371 transaction rows for a UK-based retailer, covering December 2009 through December 2011, and is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The importer stores invoice and line item records in the existing `orders` and `order_items` tables, with source, country, and currency noted on imported records. This is sales history, not a live feed, and it does not establish current supplier or warehouse conditions. [UCI dataset details](https://archive.ics.uci.edu/dataset/502/online%2Bretail%2Bii)

**Sales history is not stock data.** The retail workbook does not contain current warehouse quantities, and this project does not infer on-hand inventory or supplier performance from sales. The Inventory page displays records present in the inventory tables.

Dataset citation: Chen, D. (2012). *Online Retail II* [Dataset]. UCI Machine Learning Repository. [https://doi.org/10.24432/C5CG6D](https://doi.org/10.24432/C5CG6D).

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. |
| `GEMINI_API_KEY` | Google Gemini credential for model-backed planning. |
| `GEMINI_ROUTINE_MODEL` | Model used for routine tasks. |
| `GEMINI_COMPLEX_MODEL` | Model used for complex tasks. |
| `GEMINI_FALLBACK_MODEL` | Fallback model selection. |
| `VITE_API_URL` | Optional API origin when the Vite proxy is not used. |

Keep `.env` private. The checked-in `.env.example` contains local development defaults, not production credentials.

## Project layout

```text
backend/
  app/agents/       LangGraph workflow and specialist agents
  app/api/routes/   Task, approval, and operations endpoints
  app/db/models/    SQLModel records
  app/schemas/      Request, response, and execution-plan validation
  migrations/       Alembic migrations
  scripts/          Data import and development setup scripts
frontend/
  src/components/   Shared interface components
  src/context/      Workspace state and API synchronization
  src/pages/        Dashboard and operations pages
  src/services/     API clients
  src/styles/       Global and design-system styles
  public/ui/        README screenshots
infrastructure/    PostgreSQL Docker Compose setup
```

## Troubleshooting

- **`ModuleNotFoundError: No module named 'app'`** — run Uvicorn from the repository root using `--app-dir backend` as shown above.
- **Database connection errors** — check that the PostgreSQL container is healthy and that `DATABASE_URL` matches the `POSTGRES_*` values in `.env`.
- **Task shows as browser-only/local** — the API did not confirm submission. Check `http://localhost:8000/health`, then retry the task from its detail page.
- **Approval decision is forbidden** — run `PYTHONPATH=backend python backend/scripts/seed_dev_approver.py` and restart the API.

## Development notes

The API currently uses fixed development operator and approver identities and is intended for local development. Add authentication and authorization before exposing it beyond localhost. The approval workflow records human decisions but does not perform business actions.

Useful references: [FastAPI docs](https://fastapi.tiangolo.com/), [LangGraph docs](https://docs.langchain.com/oss/python/langgraph/), and [UCI dataset page](https://archive.ics.uci.edu/dataset/502/online%2Bretail%2Bii).
