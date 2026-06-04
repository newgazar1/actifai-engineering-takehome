# Analytics & Reporting Dashboard — API Plan

## What Already Exists

| Endpoint | Description |
|---|---|
| `GET /health` | Health check |
| `GET /users` | Lists 5 users |
| `GET /groups` | Lists 5 groups |
| `GET /user-groups` | Lists 5 join rows |
| `GET /sales` | Lists 5 sales rows |
| `GET /sales/timeseries` | Monthly time series — total revenue, avg revenue, sale count; filterable by `user_id`, `group_id`, `start` (YYYY-MM), `end` (YYYY-MM) |

The time-series endpoint covers the stated minimum requirement. Everything below extends it.

---

## Proposed Endpoints

### 1. Revenue Summary by User — `GET /analytics/users/summary`

Returns one row per user with aggregate performance metrics, optionally scoped to a date range.

**Query params:** `start`, `end`, `group_id`, `role`

**Response shape:**
```json
[
  {
    "user_id": 7,
    "name": "Gloria",
    "role": "Agent",
    "total_revenue": 125000,
    "average_revenue": 31250,
    "sale_count": 4,
    "rank": 1
  }
]
```

**Why it matters:** The front-end leaderboard view needs a ranked list of agents. Adding `rank` (via SQL `RANK()` window function over `total_revenue`) avoids the client computing rank after the fact.

---

### 2. Revenue Summary by Group — `GET /analytics/groups/summary`

Same shape as the user summary but aggregated at the group level. Because a user can belong to multiple groups, sales are attributed to all groups the seller belongs to (consistent with how the timeseries filter works today).

**Query params:** `start`, `end`

**Response shape:**
```json
[
  {
    "group_id": 1,
    "group_name": "Northeast Sales Team",
    "total_revenue": 430000,
    "average_revenue_per_sale": 21500,
    "average_revenue_per_agent": 53750,
    "sale_count": 20,
    "agent_count": 8
  }
]
```

**Why it matters:** `average_revenue_per_agent` normalises for group size, making a 3-person team fairly comparable to a 10-person team.

---

### 3. Role-Level Breakdown — `GET /analytics/roles/summary`

Aggregates performance by `users.role` (Call Center Agent, Retail Agent, Admin, Agent).

**Query params:** `start`, `end`

**Response shape:**
```json
[
  {
    "role": "Retail Agent",
    "total_revenue": 280000,
    "average_revenue": 28000,
    "sale_count": 10,
    "agent_count": 6
  }
]
```

**Why it matters:** Lets managers compare channel performance (retail vs. call center) without building a separate report.

---

### 4. User Time Series — `GET /analytics/users/:id/timeseries`

Monthly breakdown for a single user. Returns the same columns as `/sales/timeseries` plus a `cumulative_revenue` column for a running-total chart.

**Query params:** `start`, `end`

**Response shape:**
```json
[
  {
    "month": "2021-01",
    "total_revenue": 19954,
    "average_revenue": 9977,
    "sale_count": 2,
    "cumulative_revenue": 19954
  }
]
```

**Why it matters:** A cumulative line on the same chart as the monthly bars is a common dashboard pattern that lets viewers see trajectory without doing the math.

---

### 5. Group Time Series — `GET /analytics/groups/:id/timeseries`

Same as the user time series but scoped to a group. The existing `/sales/timeseries?group_id=` already does most of this; this dedicated route adds `cumulative_revenue` and is cleaner to link from a group profile page.

**Query params:** `start`, `end`

---

### 6. Top Performers — `GET /analytics/leaderboard`

Returns the top N agents by total revenue for a given period, with their rank and the percentage of total revenue they represent.

**Query params:** `start`, `end`, `limit` (default 10), `group_id`, `role`

**Response shape:**
```json
[
  {
    "rank": 1,
    "user_id": 7,
    "name": "Gloria",
    "role": "Agent",
    "total_revenue": 125000,
    "sale_count": 4,
    "pct_of_total": 18.4
  }
]
```

**Why it matters:** This is the primary widget most call-center dashboards open on. `pct_of_total` immediately shows whether top performers are carrying a disproportionate share.

---

### 7. Month-over-Month Change — `GET /analytics/mom-change`

For a given month (`month` param, YYYY-MM), returns every user's (or group's) revenue compared to the prior month, with an absolute and percentage delta.

**Query params:** `month` (required), `group_id`, `role`, `entity` (`user` or `group`, default `user`)

**Response shape:**
```json
[
  {
    "user_id": 7,
    "name": "Gloria",
    "current_month_revenue": 42000,
    "prior_month_revenue": 30000,
    "delta": 12000,
    "delta_pct": 40.0
  }
]
```

**Why it matters:** Trend direction (up/down arrows) is one of the most-requested features in sales dashboards. A dedicated endpoint avoids the front end fetching two months and doing the diff client-side.

---

### 8. Sale Distribution — `GET /analytics/sales/distribution`

Returns a histogram of sale amounts, bucketed into configurable ranges.

**Query params:** `start`, `end`, `user_id`, `group_id`, `bucket_size` (default 5000)

**Response shape:**
```json
[
  { "bucket_start": 0,     "bucket_end": 5000,  "count": 45 },
  { "bucket_start": 5000,  "bucket_end": 10000, "count": 112 },
  { "bucket_start": 10000, "bucket_end": 15000, "count": 98 }
]
```

**Why it matters:** Shows whether most sales cluster at the low end or are spread across the range. Reveals whether an agent has high variance (a few huge deals) vs. consistent mid-size sales.

---

### 9. Agent Activity Heatmap — `GET /analytics/users/:id/activity`

Returns daily sale counts (not amounts) for a user across a date range, structured for a calendar heatmap component.

**Query params:** `start`, `end`

**Response shape:**
```json
[
  { "date": "2021-01-04", "sale_count": 1 },
  { "date": "2021-01-19", "sale_count": 2 }
]
```

**Why it matters:** A GitHub-style heatmap is a natural fit for spotting which agents are consistently active vs. bursty. Requires no new data — just a different grouping of the existing `sales.date` column.

---

## SQL Techniques to Apply

| Need | Approach |
|---|---|
| Ranking agents | `RANK() OVER (ORDER BY SUM(amount) DESC)` |
| Cumulative revenue | `SUM(total_revenue) OVER (ORDER BY month)` |
| MoM delta | `LAG(total_revenue) OVER (ORDER BY month)` |
| Percentage of total | `SUM(amount) / SUM(SUM(amount)) OVER () * 100` |
| Bucket histogram | `WIDTH_BUCKET(amount, 0, max_amount, num_buckets)` |

All of these work against the existing four-table schema with no DDL changes required.

---

## Filtering Conventions (applied consistently across all endpoints)

| Param | Type | Meaning |
|---|---|---|
| `start` | `YYYY-MM` | First month to include (inclusive) |
| `end` | `YYYY-MM` | Last month to include (inclusive) |
| `user_id` | integer | Scope to a single user |
| `group_id` | integer | Scope to users in a group |
| `role` | string | Scope to users with a given role |
| `limit` | integer | Cap result rows (for leaderboard-style endpoints) |

Using consistent param names across every endpoint means the front-end team can reuse the same filter UI component and query-string builder for all analytics routes.
