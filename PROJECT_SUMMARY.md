# Project Summary — Actifai Engineering Takehome

## What This Is

A Node.js/Express REST API backed by PostgreSQL, running in Docker. The domain models a call-center sales platform: agents (users) belong to groups and generate sales records. The assignment asks for analytics endpoints to power a reporting dashboard.

---

## Tech Stack

| Layer      | Technology              |
|------------|-------------------------|
| Runtime    | Node.js 16              |
| Framework  | Express 4.16            |
| Database   | PostgreSQL 14           |
| DB Client  | node-postgres (`pg`)    |
| Containers | Docker + Compose        |

---

## Project Files

```
actifai-engineering-takehome/
├── server.js            # Express app — all HTTP endpoints defined here
├── validate.js          # Input validation middleware (types, cross-field rules)
├── seed.js              # DB seeder — creates tables and inserts seed data on first boot
├── seedUsers.sql        # 20 sample users (name, role)
├── seedGroups.sql       # 3 groups (Northeast, West Coast, Digital Sales Team)
├── seedUserGroups.sql   # 23 user→group mappings (many-to-many)
├── seedSales.sql        # ~5,000 lines (~1,000 sale records spanning 2021)
├── package.json         # Dependencies: express, pg
├── Dockerfile_api       # Docker image for the API (Node 16)
├── docker-compose.yml   # Orchestrates api + db containers
├── DOCS.md              # Project setup and DB schema reference
└── README.md            # Original assignment brief
```

---

## Database Schema

### `users`
| Column | Type        |
|--------|-------------|
| id     | SERIAL (PK) |
| name   | VARCHAR(50) |
| role   | VARCHAR(50) — "Call Center Agent", "Retail Agent", "Admin", "Agent" |

### `groups`
| Column | Type        |
|--------|-------------|
| id     | SERIAL (PK) |
| name   | VARCHAR(50) |

### `user_groups` (join table)
| Column   | Type   |
|----------|--------|
| user_id  | FK → users.id |
| group_id | FK → groups.id |

### `sales`
| Column  | Type        |
|---------|-------------|
| id      | SERIAL (PK) |
| user_id | FK → users.id |
| amount  | INTEGER     |
| date    | DATE        |

---

## Implemented Endpoints

### Core / Lookup

| Method | Path           | Query Params                                                   | Notes |
|--------|----------------|----------------------------------------------------------------|-------|
| GET    | `/health`      | —                                                              | Returns `Hello World` |
| GET    | `/users`       | `id`, `name`, `role`, `limit` (def 5)                         | Comma-separated filters, `ANY($n)` matching |
| GET    | `/groups`      | `id`, `name`, `limit` (def 5)                                  | Comma-separated filters |
| GET    | `/user-groups` | `user_id`, `group_id`, `limit` (def 5)                        | Join table lookup |
| GET    | `/sales`       | `id`, `user_id`, `amount`, `date`, `limit` (def 5)            | Comma-separated filters |

### Simple Sales Analytics

| Method | Path                          | Query Params      | Notes |
|--------|-------------------------------|-------------------|-------|
| GET    | `/sales/top`                  | `limit` (def 5)   | Highest-value sales, ordered by `amount DESC` |
| GET    | `/sales/bottom`               | `limit` (def 5)   | Lowest-value sales, ordered by `amount ASC` |
| GET    | `/sales/most-frequent-users`  | `limit` (def 5)   | Users ranked by transaction count |

### Time Series

| Method | Path                   | Query Params                                                                              | Notes |
|--------|------------------------|-------------------------------------------------------------------------------------------|-------|
| GET    | `/sales/timeseries`    | `user_id`, `group_id`, `start` (YYYY-MM), `end` (YYYY-MM)                                | Monthly aggregates; `user_id` and `group_id` are mutually exclusive |

#### `/sales/timeseries` Response Shape

```json
[
  {
    "month": "2021-01",
    "total_revenue": "148500",
    "average_revenue": "14850",
    "sale_count": "10"
  }
]
```

Scoping: if `group_id` is passed, JOINs `user_groups` to filter by group. If `user_id` is passed instead, filters directly on `sales.user_id`. `start`/`end` translate to inclusive month boundaries using `DATE_TRUNC`.

### Advanced Analytics

| Method | Path                        | Query Params                                         | Notes |
|--------|-----------------------------|------------------------------------------------------|-------|
| GET    | `/analytics/users/summary`  | `group_id`, `role`, `start`, `end`, `limit`          | One row per user: `total_revenue`, `average_revenue`, `sale_count`, `pct_of_total`, `rank` (window fn) |
| GET    | `/analytics/groups/summary` | `start`, `end`                                       | One row per group: `total_revenue`, `average_revenue_per_sale`, `average_revenue_per_agent`, `sale_count`, `agent_count` |
| GET    | `/analytics/roles/summary`  | `start`, `end`                                       | One row per role: `total_revenue`, `average_revenue`, `sale_count`, `agent_count`, `pct_of_total` |

#### `/analytics/users/summary` Response Shape

```json
[
  {
    "user_id": 3,
    "name": "Alice Smith",
    "role": "Call Center Agent",
    "total_revenue": "320000",
    "average_revenue": "16000",
    "sale_count": "20",
    "pct_of_total": "8.4",
    "rank": "1"
  }
]
```

#### `/analytics/groups/summary` Response Shape

```json
[
  {
    "group_id": 1,
    "group_name": "Northeast Sales Team",
    "total_revenue": "1200000",
    "average_revenue_per_sale": "15000",
    "sale_count": "80",
    "agent_count": "8",
    "average_revenue_per_agent": "150000"
  }
]
```

#### `/analytics/roles/summary` Response Shape

```json
[
  {
    "role": "Call Center Agent",
    "total_revenue": "2100000",
    "average_revenue": "14700",
    "sale_count": "143",
    "agent_count": "10",
    "pct_of_total": "52.3"
  }
]
```

Only roles with at least one sale in the filtered period are returned. `pct_of_total` is a window-function percentage across all returned roles.

---

## Validation (`validate.js`)

All endpoints use a shared `validate()` middleware that parses and validates query params before the handler runs. Supported types:

| Type             | Description |
|------------------|-------------|
| `positiveInt`    | Single positive integer |
| `positiveIntList`| Comma-separated positive integers → JS array |
| `month`          | `YYYY-MM` string |
| `dateList`       | Comma-separated `YYYY-MM-DD` strings → JS array |
| `stringList`     | Comma-separated strings → JS array |
| `enumList`       | Comma-separated strings validated against an allowed-values list |

Cross-field rules (e.g. `startBeforeEnd`, `mutuallyExclusive`) are passed as a second argument and run after per-param parsing. On failure, the middleware responds with `400 { error, param }`.

---

## Running Locally

```bash
npm install
docker-compose up
curl http://localhost:3000/health   # → Hello World
```

To reset the database:

```bash
docker-compose down -v
rm -rf postgres-data/
docker-compose up
```

---

## Implementation Notes

- All query params use comma-separated values mapped to `= ANY($n)` — consistent across every lookup endpoint.
- The seeder is idempotent: it checks for the `users` table before running and is a no-op if it already exists.
- `amount` is stored as `INTEGER`; seed data values range from ~1,000 to ~50,000 (likely dollars).
- Sales data spans calendar year 2021 only.
- `analytics/groups/summary` date filters are pushed into the `LEFT JOIN ON` clause (not `WHERE`) so groups with zero sales in the period still appear with zeroed metrics.
- No global error handler — an invalid non-numeric param that reaches PostgreSQL will cause an unhandled rejection and a silent 500.
