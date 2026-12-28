# RetailMind AI

RetailMind AI is an agentic AI framework that automates retail store processes using multiple specialized AI agents with human-in-the-loop governance and real-time mobile visibility.

## Architecture Overview

```text
retailmind-ai/
  api-gateway/       # Node.js 22+ / Express / TypeScript / Mongoose / Socket.IO (port 4000)
  agent-service/     # Python 3.11+ / FastAPI / LangGraph / Pydantic (port 8000)
  mobile-app/        # Expo SDK 58 / React Native / Expo Router / Redux Toolkit / Reanimated
  docs/              # API reference (API.md) & Postman collection
  PROJECT_SPEC.md    # Full project specification
  README.md
```

### Multi-Agent System
1. **Merchandising & Procurement (`procurement`)**: Demand forecasting, reorder points, supplier ranking, purchase order drafting.
2. **Supply Chain & Fulfilment (`fulfilment`)**: Location assignment, stock checks, shipment booking, tracking, stock reconciliation.
3. **Customer Experience (`customer`)**: RAG policy/FAQ search, order status, return eligibility, returns & refunds (governance-checked above Rs. 2,000).
4. **Business Decision Intelligence (`insight`)**: Daily sales & expense analysis, anomaly detection ($z$-score), category breakdowns, impact estimation.

## Prerequisites

- **Node.js** `>= 22.13.0`
- **Python** `3.11+`
- **MongoDB** (Local MongoDB Community / Compass at `mongodb://127.0.0.1:27017` or MongoDB Atlas)
- **Expo Go** on Android/iOS (SDK 58)

## Environment Setup (Windows PowerShell)

1. **API Gateway (`api-gateway/.env`)**:
   ```powershell
   cd api-gateway
   Copy-Item .env.example .env
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   Set `MONGODB_URI`, `MONGODB_DB_NAME=retail_db`, `JWT_SECRET` (generated above), `INTERNAL_SERVICE_KEY` (matching `agent-service`), `AGENT_SERVICE_URL=http://127.0.0.1:8000`, and `SEED_DEMO_PASSWORD`.

2. **Agent Service (`agent-service/.env`)**:
   ```powershell
   cd agent-service
   Copy-Item .env.example .env
   ```
   Set `MONGODB_URI`, `MONGODB_DB_NAME=retail_db`, `INTERNAL_SERVICE_KEY` (matching `api-gateway`), `GATEWAY_EVENT_CALLBACK_URL=http://127.0.0.1:4000/api/v1/internal/events`, and `DEMO_MODE=true` (or configure `LLM_PROVIDER` & `LLM_API_KEY`).

3. **Mobile App (`mobile-app/.env`)**:
   ```powershell
   cd mobile-app
   Copy-Item .env.example .env
   ```
   Find your laptop's Wi-Fi IPv4 address with `ipconfig` and set `EXPO_PUBLIC_API_URL=http://<YOUR-LAPTOP-IP>:4000`.

## Running All 3 Services (3 PowerShell Terminals)

**Terminal 1 — API Gateway:**
```powershell
cd api-gateway
npm install
npm run seed
npm run dev
```

**Terminal 2 — Agent Service:**
```powershell
cd agent-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 3 — Mobile App:**
```powershell
cd mobile-app
npm install
npx expo start
```

## Verification & Test Commands

```powershell
# Agent Service
cd agent-service
.\.venv\Scripts\python.exe -m pytest -v

# API Gateway
cd api-gateway
npm run typecheck
npm run lint
npm test
npm run build

# Mobile App
cd mobile-app
npx expo-doctor
npm run typecheck
npm run lint
npm test
```

## Common Issues

- **`Environment configuration validation failed`**: One or more required `.env` variables are missing or invalid (e.g. `JWT_SECRET` < 32 chars).
- **Phone cannot reach API Gateway**: Ensure your laptop and phone are on the same Wi-Fi, `EXPO_PUBLIC_API_URL` uses your laptop's LAN IP (not `localhost`), and Windows Firewall allows inbound TCP port `4000`.
- **Expo Go `Failed to download remote update`**: Ensure your phone and laptop are on the same Wi-Fi, or run `npx expo start --tunnel` if local LAN discovery is blocked.
- **Seed refused**: The seed script refuses to run when `NODE_ENV=production`, or when data already exists without `npm run seed -- --reset`.
