# EnterpriseOps AI

An operations workspace for researching orders, inventory, approvals, and task runs. The frontend is built with React; the API uses FastAPI, LangGraph, and PostgreSQL.

<details>
<summary>View the UI screenshots</summary>
<br>

<p align="center">
  <img src="frontend/public/ui/overview.png" alt="EnterpriseOps overview" width="49%" loading="lazy" decoding="async">
  <img src="frontend/public/ui/orders.png" alt="Orders and transaction history" width="49%" loading="lazy" decoding="async">
</p>
<p align="center">
  <img src="frontend/public/ui/agent-team.png" alt="Agent team workspace" width="88%" loading="lazy" decoding="async">
</p>

</details>

## Features

- Searchable orders and product sales history
- Inventory views backed by warehouse records
- LangGraph task planning with specialist agents
- Task reports, approval review, and audit history
- Light and dark themes with a responsive layout

Task workflows are read-only: they return findings and recommendations. They do not change orders, stock, or purchase records.

## Tech stack

React · Vite · FastAPI · LangGraph · PostgreSQL · SQLModel

## Run locally

You’ll need Python 3.11+, Node.js/npm, Docker Compose, and a Gemini API key.

1. Create the local environment file and add your Gemini key:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL and set up the backend from the repository root:

   ```bash
   docker compose -f infrastructure/docker-compose.yml up -d postgres
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r backend/requirements.txt
   alembic upgrade head
   PYTHONPATH=backend python backend/scripts/seed_dev_user.py
   ```

   Ensure `.env` has `DATABASE_URL` and `GEMINI_API_KEY` set.

3. In one terminal, start the API from the repository root:

   ```bash
   source .venv/bin/activate
   uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
   ```

4. In another terminal, install and start the frontend:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

Open <http://localhost:5173>. The API docs are at <http://localhost:8000/docs>.

To load the included real retail transaction history into PostgreSQL, run this once after starting the database and installing backend dependencies:

```bash
cd backend
python -m scripts.import_uci_retail
```

The importer uses UCI Online Retail II data (2009–2011), records the dataset source, and can be rerun to reconcile missing invoice lines. Sales history does not represent current stock.

## Main folders

```text
backend/          FastAPI app, agents, migrations, and data import scripts
frontend/         React application and UI screenshots
infrastructure/   Local PostgreSQL Docker Compose configuration
```
