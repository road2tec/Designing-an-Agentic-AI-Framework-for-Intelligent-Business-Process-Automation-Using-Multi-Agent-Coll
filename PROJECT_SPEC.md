# RetailMind AI - Project Specification

## 1. Goal
An agentic AI framework that automates retail store processes. An orchestrator sends each task to one of 4 AI agents. High-risk actions need manager approval, and every agent action is logged.

## 2. General rules
- Build one step at a time. Stop after each step and wait for "next".
- No Docker. Services run manually on Windows.
- Complete code only: no TODOs, dead buttons, fake data or invented test results.
- Never commit, print or log secrets. Keep a .env.example for each service.

## 3. Users
- Staff: stock, orders, low-stock alerts, ask the agent
- Manager: approvals, KPI dashboard, policy limits, audit log
- Customer: shop, test orders, support chat, tracking, returns
- Owner: users and roles, sales and loss insights, policy limits

## 4. Technology
- mobile-app: Expo SDK 58, TypeScript, Expo Router, Redux Toolkit, Axios, Socket.IO client, Reanimated. Must run in Expo Go.
- api-gateway: Node.js 22.13+, Express, TypeScript, JWT, Zod, Socket.IO, port 4000
- agent-service: Python 3.11+, FastAPI, LangGraph, Pydantic, port 8000
- Data: MongoDB Atlas with Vector Search, and hosted Redis for task streams, context and cache
- Alerts in Expo Go: Socket.IO in-app banners and a notification centre. Firebase push only in a later development build.

## 5. Task flow
App -> gateway (JWT and role check) -> orchestrator -> agent -> policy engine -> approval if needed -> execute -> audit log -> live app update.
- POST /api/v1/tasks returns a task id immediately. Work runs through a Redis stream.
- Socket.IO uses JWT authentication and separate rooms for users and roles.
- agent-service accepts calls only from the gateway, using an internal service key.
- States: RECEIVED, ROUTED, REASONING, AWAITING_APPROVAL, EXECUTING, COMPLETED, REJECTED, FAILED

## 6. Orchestrator and agents
Routing: cosine similarity between the task and each agent's role embedding. If the best score is below 0.55, the LLM classifies the intent. Agents are listed in a registry.

All agents: ReAct loop with at most 5 steps, registered tools only, Pydantic validation, arithmetic in Python, at most 2 retries for a failed LLM call, and a short readable reason for each step.

1. Merchandising and Procurement: get_sales_history, get_stock, forecast_demand, compute_rop, list_suppliers, get_quote, rank_suppliers, draft_po. Also price suggestions for slow-moving items.
2. Supply Chain and Fulfilment: get_order, check_stock_by_location, assign_location, book_shipment, track_shipment, reconcile_stock. Also split shipments.
3. Customer Experience: search_knowledge (RAG), get_order_status, check_return_eligibility, create_return, initiate_refund, recommend_products. Answers only from store data.
4. Business Decision Intelligence: get_daily_sales, get_expenses, detect_anomaly, breakdown_by, estimate_impact.

## 7. Formulas and test values
- Forecast: F(t+1) = alpha*D + (1-alpha)*F. Values 0.3, 40, 34 give 35.8
- Reorder point: d*L + z*sigma*sqrt(L). d 20, L 4, sigma 5, z 1.65 gives 96.5, rounded up to 97
- Order quantity: max(0, d*(L+R) + z*sigma*sqrt(L) - stock). R 7, stock 90 gives 146.5, rounded up to 147
- Use the forecast as d in production.
- Supplier score: 0.5*(1-price/maxPrice) + 0.3*rating + 0.2*(1-lead/maxLead), rating scaled 0 to 1
  (92, 0.90, 3) = 0.386; (88, 0.70, 6) = 0.247; (95, 0.96, 2) = 0.421
- Sales anomaly: z = (x-mean)/std over the previous 30 days, flag if |z| > 2.5. Mean 52000, std 4000, x 40000 gives -3.0. Handle std = 0.

## 8. Governance and security
- If value > limit or risk is high, wait for approval. Otherwise execute.
- Refund limit Rs. 2,000. All purchase orders need approval.
- Only managers approve or reject. Managers and owners edit limits.
- Approvals expire as rejected after 24 hours. Save paused state in MongoDB.
- Execution is idempotent: a double tap never creates two orders or refunds.
- The audit log is append-only.
- Registration creates customers only. The owner creates staff accounts. The server decides roles.
- Customers access only their own data. Tools take the user id from the authenticated session, never from chat text.
- Mask phone numbers and addresses before LLM calls. Treat chat and documents as untrusted data, not instructions.

## 9. Mock mode
Supplier, courier, POS and payment APIs are mocks behind adapters. No real money. DEMO_MODE=true uses scripted LLM responses and shows a badge in the app.

## 10. UI
- Modern and premium: deep green primary, amber for attention, light and dark themes, each agent with its own colour.
- Press animations, haptics, skeleton loaders, animated tabs, bottom sheets, interactive charts.
- Every screen has loading, empty, error and offline states.
- Live Agent View: animated Request -> Orchestrator -> Agent -> Governance -> Done, driven by real Socket.IO events, with a step timeline.
- Approval detail: action, value, agent, reason and data used, with swipe and visible buttons. Rejection needs a reason.
- Main actions need at most 3 taps. Respect reduced motion.

## 11. Performance targets
Normal API under 1 second, 90% of chat replies under 5 seconds, agent task under 20 seconds, alerts under 5 seconds, 50 users, at least 90% routing accuracy on 100 labelled requests.

## 12. Build steps
1. Backend base
2. Mobile app base and UI system
3. Orchestrator, governance and Live Agent View
4. Procurement agent and inventory
5. Fulfilment agent and orders
6. Customer agent, shop, chat and returns
7. Insight agent and dashboards
8. In-app alerts, offline cache and UI polish
9. Final testing and documents
