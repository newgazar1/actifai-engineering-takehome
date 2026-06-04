# Actifai Engineering Takehome — Project Documentation

## Overview

A bare-bones Node.js/Express REST API backed by a PostgreSQL database. The application models a call-center sales platform: it tracks agents (users), the groups they belong to, and the sales they generate. The purpose is to build analytics endpoints that power a reporting dashboard.

---

## Project Structure

```
actifai-engineering-takehome/
├── server.js             # Express app entry point — defines HTTP endpoints
├── seed.js               # DB seeder — creates tables and loads seed data on first boot
├── seedUsers.sql         # 20 sample users with names and roles
├── seedGroups.sql        # 3 sales groups (Northeast, West Coast, Digital)
├── seedUserGroups.sql    # Many-to-many mappings of users to groups
├── seedSales.sql         # ~1,000 sample sales records (id, user_id, amount, date)
├── package.json          # Node dependencies: express, pg
├── Dockerfile_api        # Docker image for the API service (Node 16)
├── docker-compose.yml    # Orchestrates the API + PostgreSQL containers
├── .dockerignore         # Files excluded from the Docker build context
└── .gitignore
```

---

## Database Schema

Four tables are created and seeded automatically on first startup.

### `users`
| Column | Type         | Notes              |
|--------|--------------|--------------------|
| id     | SERIAL (PK)  |                    |
| name   | VARCHAR(50)  | Agent display name |
| role   | VARCHAR(50)  | e.g. "Call Center Agent", "Retail Agent", "Admin" |

### `groups`
| Column | Type        | Notes                           |
|--------|-------------|---------------------------------|
| id     | SERIAL (PK) |                                 |
| name   | VARCHAR(50) | e.g. "Northeast Sales Team"     |

### `user_groups` (join table)
| Column   | Type   | Notes                        |
|----------|--------|------------------------------|
| user_id  | SERIAL | FK → users.id                |
| group_id | SERIAL | FK → groups.id               |

A user can belong to multiple groups.

### `sales`
| Column  | Type        | Notes                        |
|---------|-------------|------------------------------|
| id      | SERIAL (PK) |                              |
| user_id | SERIAL      | FK → users.id                |
| amount  | INTEGER     | Sale value in cents/dollars  |
| date    | DATE        | Date the sale was recorded   |

---

## Seed Data

| Entity       | Count |
|--------------|-------|
| Users        | 20    |
| Groups       | 3     |
| User–Group mappings | 23 |
| Sales records | ~1,000 (spanning 2021) |

The seeder runs once on first boot. If the `users` table already exists, it skips all inserts. To re-seed, drop the database volume and restart.

---

## Tech Stack

| Layer      | Technology          |
|------------|---------------------|
| Runtime    | Node.js 16          |
| Framework  | Express 4.16        |
| Database   | PostgreSQL 14       |
| DB Client  | node-postgres (pg)  |
| Containers | Docker + Compose    |

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- Node.js 16+ (only needed for local `npm install`)

### 1. Install dependencies

```bash
npm install
```

### 2. Start the application

```bash
docker-compose up
```

This command:
1. Pulls the `postgres:14` image and starts a database container (`actifai-takehome-db`) on port **5432**.
2. Builds the API image from `Dockerfile_api` and starts the API container (`actifai-takehome-api`) on port **3000**.
3. On first boot the API seeds the database with all tables and sample data.

### 3. Verify it's running

Open your browser or run:

```bash
curl http://localhost:3000/health
# → Hello World
```

### Stopping the application

```bash
docker-compose down
```

To also wipe the database volume (forces a full re-seed on next start):

```bash
docker-compose down -v
rm -rf postgres-data/
```

---

## Connection Details (inside Docker network)

| Setting  | Value    |
|----------|----------|
| Host     | `db`     |
| Port     | `5432`   |
| Database | `actifai`|
| User     | `user`   |
| Password | `pass`   |

These values are hard-coded in [seed.js](seed.js) and set via environment variables in [docker-compose.yml](docker-compose.yml).

---

## Existing Endpoints

| Method | Path      | Description              |
|--------|-----------|--------------------------|
| GET    | `/health` | Health check — returns `Hello World` |

New endpoints should be added in [server.js](server.js) below the `// Write your endpoints here` comment.

---

## Development Notes

- The API container mounts the entire project directory as a volume (`./:/usr/src/app`), so file changes are reflected without rebuilding the image. Restart the container (`docker-compose restart api`) to pick up changes to `server.js`.
- The database persists in the `./postgres-data/` directory between runs.
- The seeder is idempotent: it checks for the `users` table before running and skips if it already exists.
