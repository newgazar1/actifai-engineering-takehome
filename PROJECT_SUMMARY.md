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
├── seed.js              # DB seeder — creates tables and inserts seed data on first boot
├── seedUsers.sql        # 20 sample users (name, role)
├── seedGroups.sql       # 3 groups (Northeast, West Coast, Digital Sales Team)
├── seedUserGroups.sql   # 23 user→group mappings (many-to-many)
├── seedSales.sql        # ~5,000 lines (~1,000 sale records spanning 2021)
├── package.json         # Dependencies: express, pg
├── Dockerfile_api       # Docker image for the API (Node 16)
├── docker-compose.yml   # Orchestrates api + db containers
├── DOCS.md              # Project setup and DB schema reference
├── ANALYTICS_PLAN.MD    # Planned analytics endpoints (not yet implemented)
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

| Method | Path          | Query Params                          | Notes |
|--------|---------------|---------------------------------------|-------|
| GET    | `/health`     | —                                     | Returns `Hello World` |
| GET    | `/users`      | `id`, `name`, `role`, `limit` (def 5) | Comma-separated filters, `ANY($n)` matching |
| GET    | `/groups`     | `id`, `name`, `limit` (def 5)         | Comma-separated filters |
| GET    | `/user-groups`| `user_id`, `group_id`, `limit` (def 5)| Join table lookup |
| GET    | `/sales`      | `id`, `user_id`, `amount`, `date`, `limit` (def 5) | Comma-separated filters |

### Sales Analytics

| Method | Path                       | Query Params           | Notes |
|--------|----------------------------|------------------------|-------|
| GET    | `/sales/top`               | `limit` (def 5)        | Highest-value sales, ordered by `amount DESC` |
| GET    | `/sales/bottom`            | `limit` (def 5)        | Lowest-value sales, ordered by `amount ASC` |
| GET    | `/sales/most-frequent-users` | `limit` (def 5)      | Users ranked by transaction count |
| GET    | `/sales/timeseries`        | `user_id`, `group_id`, `start` (YYYY-MM), `end` (YYYY-MM) | **Core analytics endpoint** — monthly aggregates |

### `/sales/timeseries` Response Shape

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

---

## Planned But Not Yet Implemented

Documented in [ANALYTICS_PLAN.MD](ANALYTICS_PLAN.MD). Key proposed endpoints:

| Endpoint | Purpose |
|----------|---------|
| `GET /analytics/users/summary` | Per-user aggregate metrics with `RANK()` window function |
| `GET /analytics/groups/summary` | Per-group metrics including `avg_revenue_per_agent` |
| `GET /analytics/roles/summary` | Breakdown by `users.role` |
| `GET /analytics/users/:id/timeseries` | Single-user monthly series + `cumulative_revenue` |
| `GET /analytics/groups/:id/timeseries` | Same for a group |
| `GET /analytics/leaderboard` | Top N agents with `pct_of_total` revenue |
| `GET /analytics/mom-change` | Month-over-month revenue delta per user or group |
| `GET /analytics/sales/distribution` | Histogram of sale amounts by bucket |
| `GET /analytics/users/:id/activity` | Daily sale counts for a calendar heatmap |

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
- No error handling is present for invalid query param types (e.g. non-numeric `user_id`). PostgreSQL will throw and Express will silently crash the request.
- `amount` is stored as `INTEGER` — unclear whether it's cents or dollars; the seed data contains values ranging from ~1,000 to ~50,000.
- Sales data spans calendar year 2021 only.
