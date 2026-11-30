<div align="center">

# EnterpriseOps AI

**Multi-agent operations workspace with human-in-the-loop verification.**

[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React_19-20232A?style=flat&logo=react&logoColor=61DAFB)](https://react.dev/)
[![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=flat&logo=langchain&logoColor=white)](https://langchain-ai.github.io/langgraph/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Gemini](https://img.shields.io/badge/Gemini-4285F4?style=flat&logo=google&logoColor=white)](https://ai.google.dev/)

[Architecture](#architecture) · [Agents](#agents) · [Quick Start](#quick-start) · [API](#api) · [Configuration](#configuration)

<br />

<img src="frontend/public/ui/overview.png" alt="EnterpriseOps AI Overview" width="100%" />

</div>

<br />

EnterpriseOps AI turns operational objectives into structured, auditable investigations. An orchestrator builds a bounded execution plan, specialist agents inspect orders, inventory, and suppliers in dependency order, and an independent verifier checks the recommendation before human sign-off.

> [!IMPORTANT]
> **Read-only execution boundary:** Agents only investigate and recommend. Neither agent runs nor approval decisions mutate live fulfillment, purchasing, or inventory records.

---

## Interface

<table>
  <tr>
    <td width="50%">
      <img src="frontend/public/ui/orders.png" alt="Orders and transaction history" />
      <p align="center"><sub><b>Orders &amp; Products</b> — Searchable transaction history</sub></p>
    </td>
    <td width="50%">
      <img src="frontend/public/ui/agent-team.png" alt="Specialist agent directory" />
      <p align="center"><sub><b>Agent Team</b> — Specialist roles and run activity</sub></p>
    </td>
  </tr>
</table>

<details>
<summary><b>All workspace views</b></summary>

| View | Purpose |
|---|---|
| **Overview** | Operational activity, task status, and items awaiting review |
| **Tasks & Reports** | Launch investigations, inspect execution traces, and read findings |
| **Approvals** | Review verified recommendations and record human decisions |
| **Orders & Products** | Search historical order and product records |
| **Inventory** | Inspect warehouse stock and reorder thresholds |
| **Agent Team** | View specialist roles and recent activity |
| **Audit Log** | Trace recorded task and approval events |
| **Settings** | Configure local workspace preferences |

</details>

---

## Architecture

Task execution runs synchronously inside the API request lifecycle using LangGraph, persisting state and checkpoints directly to PostgreSQL.

```mermaid
flowchart TB
    A["Operational Objective"] --> B["Orchestrator · Validate &amp; Plan"]
    B --> C

    subgraph S["Specialist Investigation (Dependency Order)"]
      direction LR
      C["Order"] --> D["Inventory"] --> E["Procurement"]
    end

    E --> F["Fulfillment Recommendation"]
    F --> G["Independent Verification"]
    G --> H{"Human Review?"}
    H -->|Yes| I["Approval Record"]
    H -->|No| J["Final Report"]
    I --> J
    J --> K[("PostgreSQL · Records &amp; Checkpoints")]
```

---

## Agents

| Agent | Role |
|---|---|
| **Orchestrator** | Parses the objective and builds a bounded execution plan |
| **Order** | Inspects order details and historical transaction records |
| **Inventory** | Checks warehouse stock levels and SKU availability |
| **Procurement** | Evaluates supplier options when stock shortages exist |
| **Fulfillment** | Synthesizes specialist findings into a fulfillment recommendation |
| **Verification** | Independently validates findings and flags gaps before sign-off |

---

## Quick Start

**Prerequisites:** Python 3.11+, Node.js & npm, Docker Compose, and a Gemini API key.

### 1. Environment & Database

```bash
cp .env.example .env
# Add your GEMINI_API_KEY to .env

docker compose -f infrastructure/docker-compose.yml up -d
```

### 2. Backend Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt

alembic upgrade head
PYTHONPATH=backend python backend/scripts/seed_dev_user.py
PYTHONPATH=backend python backend/scripts/seed_dev_approver.py
```

Start the API server:

```bash
uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

> Swagger docs are available at `http://localhost:8000/docs`.

### 3. Frontend

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`.

<details>
<summary><b>Optional: Import UCI Online Retail II sample dataset</b></summary>

Imports 1,067,371 historical transaction records (Dec 2009 – Dec 2011) from the [UCI Online Retail II](https://doi.org/10.24432/C5CG6D) dataset (CC BY 4.0). With `.venv` active:

```bash
cd backend
python -m scripts.import_uci_retail
```

> [!NOTE]
> This is historical transaction data for search and testing, not live inventory or sales.

</details>

---

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service and database health |
| `POST` | `/api/tasks` | Create and run an investigation |
| `GET` | `/api/tasks` | List tasks |
| `GET` | `/api/tasks/{task_id}` | Get task details |
| `GET` | `/api/tasks/{task_id}/report` | Get the final task report |
| `GET` | `/api/approvals` | List approval requests |
| `GET` | `/api/approvals/{approval_id}` | Get approval details |
| `POST` | `/api/approvals/{approval_id}/decision` | Record a human decision |
| `GET` | `/api/orders` | Search orders |
| `GET` | `/api/products` | Search products |
| `GET` | `/api/inventory` | Inspect inventory |

<details>
<summary><b>Example: Create an investigation task</b></summary>

Objectives accept 10–2,000 characters; priorities are `low`, `normal`, `high`, or `critical`.

```bash
curl -X POST http://localhost:8000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "objective": "Investigate delayed order ORD-1042 and recommend fulfillment options",
    "priority": "high"
  }'
```

</details>

---

## Configuration

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_ROUTINE_MODEL` | Model used for routine planning |
| `GEMINI_COMPLEX_MODEL` | Model used for complex planning |
| `GEMINI_FALLBACK_MODEL` | Fallback model |
| `VITE_API_URL` | Frontend API base URL |

> [!NOTE]
> Local development uses fixed seed identities (`operator@enterpriseops.local`). Configure authentication and authorization before deploying beyond localhost.

---

## Project Structure

```text
backend/
  app/
    agents/         # Orchestrator, specialist agents, and LangGraph state
    api/routes/     # FastAPI route handlers
    db/             # SQLModel models and DB session
    schemas/        # Request, response, and plan schemas
    services/       # Task and domain services
  migrations/       # Alembic migrations
  scripts/          # Seed and dataset import scripts

frontend/
  public/ui/        # Interface screenshots
  src/              # React 19 + Vite application

infrastructure/     # Docker Compose setup
```
