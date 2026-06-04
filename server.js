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

  await db.connect();

  // App
  const app = express();

  // Health check
  app.get('/health', (req, res) => {
    res.send('Hello World');
  });

  // Write your endpoints here

  app.get('/users', async (req, res) => {
    const result = await db.query('SELECT * FROM users ORDER BY id LIMIT 5');
    res.json(result.rows);
  });

  app.get('/groups', async (req, res) => {
    const result = await db.query('SELECT * FROM groups ORDER BY id LIMIT 5');
    res.json(result.rows);
  });

  app.get('/user-groups', async (req, res) => {
    const result = await db.query('SELECT * FROM user_groups LIMIT 5');
    res.json(result.rows);
  });

  app.get('/sales', async (req, res) => {
    const result = await db.query('SELECT * FROM sales ORDER BY id LIMIT 5');
    res.json(result.rows);
  });


  app.listen(PORT, HOST);
  console.log(`Server is running on http://${HOST}:${PORT}`);
}

start();
