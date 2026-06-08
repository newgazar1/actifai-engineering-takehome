'use strict';

const express = require('express');
const { Client } = require('pg');
const seeder = require('./seed');

// Constants
const PORT = 3000;
const HOST = '0.0.0.0';

const db = new Client({
  host: 'db',
  port: 5432,
  user: 'user',
  password: 'pass',
  database: 'actifai',
});

async function start() {
  // Seed the database
  await seeder.seedDatabase();

  // Connect to db
  await db.connect();

  // App
  const app = express();
  app.use(express.json());

  // Health check
  app.get('/health', (req, res) => {
    res.send('Hello World');
  });

  // Write your endpoints here

  // Returns users filtered by comma-separated id, name, and/or role. Defaults to 5 results.
  app.get('/users', async (req, res) => {
    const { id, name, role, limit = 5 } = req.query;
    const params = [];
    const conditions = [];

    if (id) {
      params.push(id.split(',').map(Number));
      conditions.push(`id = ANY($${params.length})`);
    }

    if (name) {
      params.push(name.split(','));
      conditions.push(`name = ANY($${params.length})`);
    }

    if (role) {
      params.push(role.split(','));
      conditions.push(`role = ANY($${params.length})`);
    }

    params.push(parseInt(limit, 10) || 5);
    let where = '';
    if (conditions.length) {
      where = `WHERE ${conditions.join(' AND ')}`;
    }
    const sql = `SELECT * FROM users ${where} ORDER BY id LIMIT $${params.length}`;
    const result = await db.query(sql, params);
    res.json(result.rows);
  });

  // Returns groups filtered by comma-separated id and/or name. Defaults to 5 results.
  app.get('/groups', async (req, res) => {
    const { id, name, limit = 5 } = req.query;
    const params = [];
    const conditions = [];

    if (id) {
      params.push(id.split(',').map(Number));
      conditions.push(`id = ANY($${params.length})`);
    }

    if (name) {
      params.push(name.split(','));
      conditions.push(`name = ANY($${params.length})`);
    }

    params.push(parseInt(limit, 10) || 5);
    let where = '';
    if (conditions.length) {
      where = `WHERE ${conditions.join(' AND ')}`;
    }
    const sql = `SELECT * FROM groups ${where} ORDER BY id LIMIT $${params.length}`;

    const result = await db.query(sql, params);
    res.json(result.rows);
  });

  // Returns user-group memberships filtered by comma-separated user_id and/or group_id. Defaults to 5 results.
  app.get('/user-groups', async (req, res) => {
    const { user_id, group_id, limit = 5 } = req.query;
    const params = [];
    const conditions = [];

    if (user_id) {
      params.push(user_id.split(',').map(Number));
      conditions.push(`user_id = ANY($${params.length})`);
    }

    if (group_id) {
      params.push(group_id.split(',').map(Number));
      conditions.push(`group_id = ANY($${params.length})`);
    }

    params.push(parseInt(limit, 10) || 5);
    let where = '';
    if (conditions.length) {
      where = `WHERE ${conditions.join(' AND ')}`;
    }
    const sql = `SELECT * FROM user_groups ${where} LIMIT $${params.length}`;

    const result = await db.query(sql, params);
    res.json(result.rows);
  });

  // Returns sales records filtered by comma-separated id, user_id, amount, and/or date. Defaults to 5 results.
  app.get('/sales', async (req, res) => {
    const { id, user_id, amount, date, limit = 5 } = req.query;
    const params = [];
    const conditions = [];

    if (id) {
      params.push(id.split(',').map(Number));
      conditions.push(`id = ANY($${params.length})`);
    }

    if (user_id) {
      params.push(user_id.split(',').map(Number));
      conditions.push(`user_id = ANY($${params.length})`);
    }

    if (amount) {
      params.push(amount.split(',').map(Number));
      conditions.push(`amount = ANY($${params.length})`);
    }

    if (date) {
      params.push(date.split(','));
      conditions.push(`date = ANY($${params.length})`);
    }

    params.push(parseInt(limit, 10) || 5);
    let where = '';
    if (conditions.length) {
      where = `WHERE ${conditions.join(' AND ')}`;
    }
    const sql = `SELECT * FROM sales ${where} ORDER BY id LIMIT $${params.length}`;

    const result = await db.query(sql, params);
    res.json(result.rows);
  });


  // Returns the most expensive sales records ordered by amount descending. Defaults to 5 results.
  app.get('/sales/top', async (req, res) => {
    const { limit = 5 } = req.query;
    const result = await db.query(
      'SELECT * FROM sales ORDER BY amount DESC LIMIT $1',
      [parseInt(limit, 10) || 5]
    );
    res.json(result.rows);
  });

  // Returns the least expensive sales records ordered by amount ascending. Defaults to 5 results.
  app.get('/sales/bottom', async (req, res) => {
    const { limit = 5 } = req.query;
    const result = await db.query(
      'SELECT * FROM sales ORDER BY amount ASC LIMIT $1',
      [parseInt(limit, 10) || 5]
    );
    res.json(result.rows);
  });

    // Returns users ranked by number of sales transactions descending. Defaults to 5 results.
  app.get('/sales/most-frequent-users', async (req, res) => {
    const { limit = 5 } = req.query;
    const result = await db.query(
      `SELECT user_id, COUNT(*) AS sale_count
       FROM sales
       GROUP BY user_id
       ORDER BY sale_count DESC
       LIMIT $1`,
      [parseInt(limit, 10) || 5]
    );
    res.json(result.rows);
  });

  // Returns monthly revenue aggregates (total, average, count) optionally scoped to a user or group and filtered by start/end month (YYYY-MM).
  app.get('/sales/timeseries', async (req, res) => {
    const { user_id, group_id, start, end } = req.query;

    const params = [];
    const conditions = [];
    let join = '';

    if (group_id) {
      params.push(parseInt(group_id, 10));
      join = `JOIN user_groups ug ON sales.user_id = ug.user_id`;
      conditions.push(`ug.group_id = $${params.length}`);
    } else if (user_id) {
      params.push(parseInt(user_id, 10));
      conditions.push(`sales.user_id = $${params.length}`);
    }

    if (start) {
      params.push(start + '-01');
      conditions.push(`sales.date >= $${params.length}`);
    }

    if (end) {
      // exclusive upper bound: first day of the month after `end`
      const [year, month] = end.split('-').map(Number);
      const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      params.push(nextMonth);
      conditions.push(`sales.date < $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        TO_CHAR(DATE_TRUNC('month', sales.date), 'YYYY-MM') AS month,
        SUM(sales.amount)            AS total_revenue,
        ROUND(AVG(sales.amount))     AS average_revenue,
        COUNT(*)                     AS sale_count
      FROM sales
      ${join}
      ${where}
      GROUP BY 1
      ORDER BY 1
    `;

    const result = await db.query(sql, params);
    res.json(result.rows);
  });

  // Returns one row per user with total_revenue, average_revenue, sale_count, pct_of_total, and rank.
  // Optional filters: start (YYYY-MM), end (YYYY-MM), group_id, role, limit.
  app.get('/analytics/users/summary', async (req, res) => {
    const { start, end, group_id, role, limit } = req.query;
    const params = [];
    const conditions = [];
    let groupJoin = '';

    if (group_id) {
      params.push(parseInt(group_id, 10));
      groupJoin = `JOIN user_groups ug ON u.id = ug.user_id`;
      conditions.push(`ug.group_id = $${params.length}`);
    }

    if (role) {
      params.push(role.split(','));
      conditions.push(`u.role = ANY($${params.length})`);
    }

    if (start) {
      params.push(start + '-01');
      conditions.push(`s.date >= $${params.length}`);
    }

    if (end) {
      const [year, month] = end.split('-').map(Number);
      const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      params.push(nextMonth);
      conditions.push(`s.date < $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const limitClause = limit ? `LIMIT $${params.push(parseInt(limit, 10)) && params.length}` : '';

    const sql = `
      SELECT
        u.id                                                             AS user_id,
        u.name,
        u.role,
        SUM(s.amount)                                                    AS total_revenue,
        ROUND(AVG(s.amount))                                             AS average_revenue,
        COUNT(s.id)                                                      AS sale_count,
        ROUND(
          SUM(s.amount)::numeric / SUM(SUM(s.amount)) OVER () * 100, 1
        )                                                                AS pct_of_total,
        RANK() OVER (ORDER BY SUM(s.amount) DESC)                        AS rank
      FROM users u
      JOIN sales s ON s.user_id = u.id
      ${groupJoin}
      ${where}
      GROUP BY u.id, u.name, u.role
      ORDER BY rank
      ${limitClause}
    `;

    const result = await db.query(sql, params);
    res.json(result.rows);
  });

  // Returns one row per group with total_revenue, average_revenue_per_sale, average_revenue_per_agent, sale_count, and agent_count.
  // Optional filters: start (YYYY-MM), end (YYYY-MM).
  // Date filters go in the LEFT JOIN ON clause so groups with no sales in the period still appear with zeroed metrics.
  app.get('/analytics/groups/summary', async (req, res) => {
    const { start, end } = req.query;
    const params = [];
    const joinConditions = [`s.user_id = ug.user_id`];

    if (start) {
      params.push(start + '-01');
      joinConditions.push(`s.date >= $${params.length}`);
    }

    if (end) {
      const [year, month] = end.split('-').map(Number);
      const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      params.push(nextMonth);
      joinConditions.push(`s.date < $${params.length}`);
    }

    const sql = `
      SELECT
        g.id                                                                    AS group_id,
        g.name                                                                  AS group_name,
        COALESCE(SUM(s.amount), 0)                                              AS total_revenue,
        ROUND(COALESCE(AVG(s.amount), 0))                                       AS average_revenue_per_sale,
        COUNT(s.id)                                                             AS sale_count,
        COUNT(DISTINCT ug.user_id)                                              AS agent_count,
        CASE
          WHEN COUNT(DISTINCT ug.user_id) > 0
          THEN ROUND(COALESCE(SUM(s.amount), 0)::numeric / COUNT(DISTINCT ug.user_id))
          ELSE 0
        END                                                                     AS average_revenue_per_agent
      FROM groups g
      JOIN user_groups ug ON g.id = ug.group_id
      LEFT JOIN sales s ON ${joinConditions.join(' AND ')}
      GROUP BY g.id, g.name
      ORDER BY total_revenue DESC
    `;

    const result = await db.query(sql, params);
    res.json(result.rows);
  });

  app.listen(PORT, HOST);
  console.log(`Server is running on http://${HOST}:${PORT}`);
}

start();
