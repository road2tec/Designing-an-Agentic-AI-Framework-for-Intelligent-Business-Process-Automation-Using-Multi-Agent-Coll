# RetailMind AI — API Documentation (Step 1)

Base URL: `http://localhost:4000`

All responses follow a consistent envelope:

**Success:**
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Readable message",
    "details": []
  }
}
```

Money values are stored and returned as integer `paise` (`pricePaise`) alongside a display `priceRupees` field.

---

## Health

### `GET /health`
- **Access:** Public
- **Response (`200` healthy / `503` degraded):**
```json
{
  "success": true,
  "data": {
    "server": "up",
    "mongodb": { "status": "up", "latencyMs": 12 },
    "redis": { "status": "up", "latencyMs": 8 },
    "uptimeSeconds": 42,
    "timestamp": "2026-12-24T08:00:00.000Z"
  },
  "meta": {}
}
```

---

## Authentication

### `POST /api/v1/auth/register`
- **Access:** Public (strict rate limit). Always creates a `customer` account; sending `role` is rejected with `400`.
- **Request Body:**
```json
{
  "name": "Ananya Iyer",
  "email": "ananya@example.com",
  "phone": "+91-9810012345",
  "password": "Password123"
}
```
- **Response (`201`):**
```json
{
  "success": true,
  "data": {
    "token": "<jwt>",
    "user": {
      "id": "...",
      "name": "Ananya Iyer",
      "email": "ananya@example.com",
      "phone": "+91-9810012345",
      "role": "customer",
      "isActive": true
    }
  },
  "meta": {}
}
```

### `POST /api/v1/auth/login`
- **Access:** Public (strict rate limit). Wrong email and wrong password return identical `401 INVALID_CREDENTIALS`.
- **Request Body:**
```json
{
  "email": "owner@retailmind.test",
  "password": "<your-password>"
}
```
- **Response (`200`):** Same shape as register (`token` + `user`).

### `GET /api/v1/auth/me`
- **Access:** Any authenticated user (`Bearer <token>`).
- **Response (`200`):** `{ "success": true, "data": { "user": { ... } }, "meta": {} }`

### `PATCH /api/v1/auth/me`
- **Access:** Any authenticated user. Updates `name` and/or `phone` only.
- **Request Body:**
```json
{
  "name": "Ananya R. Iyer",
  "phone": "+91-9810099999"
}
```
- **Response (`200`):** `{ "success": true, "data": { "user": { ... } }, "meta": {} }`

---

## Products

### `GET /api/v1/products`
- **Access:** Any authenticated user. Customer-safe fields only (no supplier prices, reorder points, or internal stock).
- **Query Params:** `search`, `category`, `sortBy` (`name` | `pricePaise` | `createdAt`), `sortOrder` (`asc` | `desc`), `page` (default `1`), `limit` (default `20`, max `100`).
- **Response (`200`):**
```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": "...",
        "sku": "GRN-001",
        "name": "Aged Basmati Rice 5kg",
        "category": "Staples & Grains",
        "description": "Long-grain aromatic basmati rice, 5kg pack",
        "pricePaise": 62000,
        "priceRupees": 620,
        "isActive": true
      }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 40, "totalPages": 2 }
}
```

### `GET /api/v1/products/:id`
- **Access:** Any authenticated user.
- **Response (`200`):** `{ "success": true, "data": { "product": { ... } }, "meta": {} }`

---

## Inventory

### `GET /api/v1/inventory`
- **Access:** `staff`, `manager`, `owner` (`403` for `customer`).
- **Query Params:** `search`, `category`, `locationId`, `page`, `limit`.
- **Response (`200`):**
```json
{
  "success": true,
  "data": {
    "inventory": [
      {
        "productId": "...",
        "sku": "GRN-001",
        "name": "Aged Basmati Rice 5kg",
        "category": "Staples & Grains",
        "pricePaise": 62000,
        "priceRupees": 620,
        "reorderPoint": 20,
        "safetyStock": 10,
        "totalStock": 20,
        "lowStock": true,
        "stockByLocation": [
          { "locationId": "...", "locationName": "Main Store", "locationType": "store", "quantity": 8 },
          { "locationId": "...", "locationName": "Warehouse", "locationType": "warehouse", "quantity": 12 }
        ]
      }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 40, "totalPages": 2 }
}
```

### `GET /api/v1/inventory/low-stock`
- **Access:** `staff`, `manager`, `owner`. Returns only products where `totalStock <= reorderPoint`.

---

## Users (Owner Only)

### `GET /api/v1/users`
- **Access:** `owner` only (`403` for all other roles).
- **Query Params:** `search`, `role` (`staff` | `manager` | `customer` | `owner`), `page`, `limit`.

### `POST /api/v1/users`
- **Access:** `owner` only.
- **Request Body:**
```json
{
  "name": "Kiran Rao",
  "email": "kiran@retailmind.test",
  "phone": "+91-9810011223",
  "password": "Password123",
  "role": "staff"
}
```
- **Response (`201`):** Created user without `passwordHash`.

### `PATCH /api/v1/users/:id`
- **Access:** `owner` only. Updates `role` and/or `isActive` only. Cannot disable or demote the last active owner (`409 LAST_OWNER_PROTECTION`).
- **Request Body:**
```json
{
  "role": "manager",
  "isActive": true
}
```

---

## Agent Tasks & Live Events (Step 3)

### `POST /api/v1/tasks`
- **Access:** `staff`, `manager` (`403` for `customer` and `owner`).
- **Request Body:**
```json
{
  "text": "Run a system check",
  "idempotencyKey": "task-1735000000-abc123"
}
```
- **Response (`202`):** Returns `{ "success": true, "data": { "task": { ... } }, "meta": { "deduplicated": false } }`.
- **Error (`503`):** If `agent-service` is down, marks the task `FAILED` and returns `AGENT_SERVICE_UNAVAILABLE`.

### `GET /api/v1/tasks`
- **Access:** Task owner; `manager` and `owner` can read all tasks.
- **Query Params:** `page`, `limit`.

### `GET /api/v1/tasks/:id`
- **Access:** Task owner, `manager`, or `owner` (`403` for another user's task).

### `GET /api/v1/tasks/:id/events?after=<sequence>`
- **Access:** Task owner, `manager`, or `owner`. Returns ordered `task_events` with `sequence > after`.

### `GET /api/v1/agents`
- **Access:** `staff`, `manager`, `owner`. Returns agent registry entries (`id`, `name`, `description`, `colourKey`, `capabilities`, `allowedRoles`, `status`).

---

## Approvals & Audit Logs (Step 3)

### `GET /api/v1/approvals`
- **Access:** `manager` only (`403` for all other roles).
- **Query Params:** `status` (`pending` | `approved` | `rejected` | `expired`), `page`, `limit`. Returns `meta.pendingCount`.

### `GET /api/v1/approvals/:id`
- **Access:** `manager` only.

### `POST /api/v1/approvals/:id/approve`
- **Access:** `manager` only. Atomically transitions `pending -> approved`, writes audit log, emits `approval:updated`, and resumes the paused LangGraph task. Returns `409` if already decided or expired.

### `POST /api/v1/approvals/:id/reject`
- **Access:** `manager` only.
- **Request Body:** `{ "reason": "Exceeds weekly test budget" }` (`5..300` characters).

### `GET /api/v1/audit-logs`
- **Access:** `manager` and `owner` only. Read-only (no edit or delete endpoints).
- **Query Params:** `taskId`, `agent`, `action`, `page`, `limit`.

---

## Procurement & Suppliers (Step 4)

### `GET /api/v1/purchase-orders`
- **Access:** `staff`, `manager`, `owner` (`403` for `customer`).
- **Query Params:** `status`, `page`, `limit`.

### `GET /api/v1/purchase-orders/:id`
- **Access:** `staff`, `manager`, `owner`.

### `GET /api/v1/suppliers`
- **Access:** `staff`, `manager`, `owner`. Returns active suppliers sorted by rating.

---

## Orders & Fulfilment (Step 5)

### `GET /api/v1/orders`
- **Access:** `staff`, `manager`, `owner` (all orders); `customer` (own orders only).
- **Query Params:** `status`, `page`, `limit`.

### `GET /api/v1/orders/:id`
- **Access:** `staff`, `manager`, `owner`, or the order's `customerId` (`403` for other customers).

### `PATCH /api/v1/orders/:id/status`
- **Access:** `staff`, `manager`, `owner`. Body: `{ "status": "confirmed" | "packed" | "shipped" | "delivered" }`.

### `POST /api/v1/orders`
- **Access:** `customer`. Body: `{ "items": [{ "productId": "...", "quantity": 2 }] }`. Server computes `totalPaise`.

---

## Returns, Analytics, Policies & Notifications (Steps 6–8)

### `GET /api/v1/returns` & `POST /api/v1/returns`
- **Access:** `customer` (own orders/returns) and `staff`, `manager`, `owner`.

### `GET /api/v1/analytics/overview`
- **Access:** `manager`, `owner`. Returns 30-day revenue, expenses, net margin, sales anomaly z-score, and category breakdown.

### `GET /api/v1/policies` & `PATCH /api/v1/policies/:key`
- **Access:** `manager`, `owner`. Updates policy value and appends an `audit_logs` record.

### `GET /api/v1/notifications` & `PATCH /api/v1/notifications/:id/read`
- **Access:** Any authenticated user (scoped to own `userId`).

---

## Socket.IO Events
- Connect with `{ auth: { token: "<jwt>" } }`.
- Server verifies JWT + DB `isActive` and joins `user:<userId>` and `role:<role>`.
- Events emitted: `task:event`, `task:updated` (to task owner only), `approval:created`, `approval:updated` (to `role:manager` only).

