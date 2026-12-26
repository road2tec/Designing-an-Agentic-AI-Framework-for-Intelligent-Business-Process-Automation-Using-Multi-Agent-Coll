# RetailMind AI — Agent Service

FastAPI + LangGraph orchestrator, governance engine, and development System Check Agent.

> **Status:** Step 3 implemented (`127.0.0.1:8000`).

## Setup (Windows PowerShell)

```powershell
cd agent-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Fill in `.env` (matching `api-gateway/.env` for `MONGODB_URI`, `MONGODB_DB_NAME`, `REDIS_URL`, and `INTERNAL_SERVICE_KEY`), then run:

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Run tests:
```powershell
.\.venv\Scripts\pytest.exe -v
```
