# RetailMind AI — Step 1: Backend Base

RetailMind AI is an agentic AI framework that automates retail store processes using multiple AI agents with human-in-the-loop approval.

This repository currently implements **Step 1: Backend Base (`api-gateway`)** using Node.js 22.13+, TypeScript (strict mode), Express, Mongoose (MongoDB Atlas), ioredis (hosted Redis), Zod, Helmet, CORS, Pino, Jest, and Supertest.

## Folder Structure

```text
retailmind-ai/
  api-gateway/       # Express + TypeScript API Gateway
    src/
      config/        # Env validation (Zod), MongoDB, Redis, Pino logger
      models/        # 19 typed Mongoose schemas
      routes/        # Express route definitions
      controllers/   # Request/response handlers
      services/      # Business logic
      middleware/    # Auth, roles, validation, error handling, rate limiting
      validators/    # Zod request schemas
      utils/         # Paise/rupees helpers, response helpers, AppError
      seed/          # Deterministic Indian retail seed script
      app.ts         # Express app (exported for tests)
      server.ts      # HTTP server entrypoint (0.0.0.0:PORT)
    tests/           # Jest + Supertest integration tests
    .env.example
  agent-service/     # Placeholder for Step 2+ (Python AI agents)
  mobile-app/        # Placeholder for Step 2+ (Mobile client)
  docs/              # API documentation & Postman collection
  .gitignore
  README.md
```

## Prerequisites

- **Node.js** `>= 22.13.0`
- **Hosted MongoDB Atlas** cluster (`MONGODB_URI`)
- **Hosted Redis** instance (`REDIS_URL`)

## Setup (Windows PowerShell)

1. **Install dependencies:**
   ```powershell
   cd api-gateway
   npm install
   ```

2. **Create `.env` from `.env.example`:**
   ```powershell
   Copy-Item .env.example .env
   ```

3. **Generate a strong `JWT_SECRET` (at least 32 characters):**
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

4. **Fill in `.env`:**
   - `NODE_ENV=development`
   - `PORT=4000`
   - `MONGODB_URI=` your MongoDB Atlas connection string
   - `MONGODB_DB_NAME=retail_db`
   - `REDIS_URL=` your hosted Redis URL (`redis://...` or `rediss://...`)
   - `JWT_SECRET=` the generated 96-char hex string
   - `JWT_EXPIRES_IN=24h`
   - `CORS_ORIGINS=http://localhost:3000` (or `*` for local mobile testing)
   - `SEED_DEMO_PASSWORD=` a strong password (>= 8 chars, letter + number) for demo accounts

## Run Commands

Run from `api-gateway/`:

```powershell
# Development (watch mode)
npm run dev

# Seed database (refuses to run in production; stops if data exists unless --reset)
npm run seed
npm run seed -- --reset

# Typecheck, lint, test, and build
npm run typecheck
npm run lint
npm test
npm run build

# Start compiled production build
npm start
```

## Common Errors

- **`Environment configuration validation failed`**: One or more required variables in `.env` are missing or invalid (e.g., `JWT_SECRET` < 32 characters). Check `.env` against `.env.example`.
- **`MONGODB_URI` connection timeout**: Ensure your current IP address is allowlisted in MongoDB Atlas Network Access.
- **`EADDRINUSE` on port 4000**: Another process is using port 4000. Stop it or change `PORT` in `.env`.
- **Seed refused**: The seed script refuses to run when `NODE_ENV=production`, or when data already exists without `--reset`.
