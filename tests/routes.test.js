'use strict';

jest.mock('../seed', () => ({ seedDatabase: jest.fn() }));

const request = require('supertest');
const { createApp } = require('../server');

const mockDb = { query: jest.fn() };
const app = createApp(mockDb);

beforeEach(() => mockDb.query.mockReset());

// ─── /health ─────────────────────────────────────────────────────────────────

describe('GET /health', () => {
  it('returns 200 Hello World', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.text).toBe('Hello World');
  });
});

// ─── /users ──────────────────────────────────────────────────────────────────

describe('GET /users', () => {
  it('returns rows from the database', async () => {
    const rows = [{ id: 1, name: 'Alice', role: 'Admin' }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/users');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await request(app).get('/users?id=abc');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.param).toBe('id');
  });

  it('returns 400 for an unknown role', async () => {
    const res = await request(app).get('/users?role=Unknown');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('role');
  });

  it('returns 400 for an invalid limit', async () => {
    const res = await request(app).get('/users?limit=0');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('limit');
  });
});

// ─── /groups ─────────────────────────────────────────────────────────────────

describe('GET /groups', () => {
  it('returns rows from the database', async () => {
    const rows = [{ id: 1, name: 'Northeast' }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/groups');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await request(app).get('/groups?id=bad');
    expect(res.status).toBe(400);
  });
});

// ─── /user-groups ─────────────────────────────────────────────────────────────

describe('GET /user-groups', () => {
  it('returns rows from the database', async () => {
    const rows = [{ user_id: 1, group_id: 2 }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/user-groups');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });
});

// ─── /sales ──────────────────────────────────────────────────────────────────

describe('GET /sales', () => {
  it('returns rows from the database', async () => {
    const rows = [{ id: 1, user_id: 2, amount: 5000, date: '2021-03-10' }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('returns 400 for an invalid date format', async () => {
    const res = await request(app).get('/sales?date=2021-3-1');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('date');
  });
});

// ─── /sales/top & /sales/bottom ──────────────────────────────────────────────

describe('GET /sales/top', () => {
  it('returns the top sales rows', async () => {
    const rows = [{ id: 5, user_id: 1, amount: 50000, date: '2021-06-15' }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/top');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('returns 400 for an invalid limit', async () => {
    const res = await request(app).get('/sales/top?limit=-1');
    expect(res.status).toBe(400);
  });
});

describe('GET /sales/bottom', () => {
  it('returns the bottom sales rows', async () => {
    const rows = [{ id: 2, user_id: 3, amount: 100, date: '2021-01-05' }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/bottom');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });
});

// ─── /sales/most-frequent-users ──────────────────────────────────────────────

describe('GET /sales/most-frequent-users', () => {
  it('returns ranked users', async () => {
    const rows = [{ user_id: 1, sale_count: '25' }];
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/most-frequent-users');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });
});

// ─── /sales/timeseries ───────────────────────────────────────────────────────

describe('GET /sales/timeseries', () => {
  const rows = [{ month: '2021-01', total_revenue: '10000', average_revenue: '5000', sale_count: '2' }];

  it('returns monthly aggregates', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/timeseries');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('accepts a start filter', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/timeseries?start=2021-03');
    expect(res.status).toBe(200);
    expect(mockDb.query).toHaveBeenCalledWith(
      expect.stringContaining('sales.date >='),
      expect.arrayContaining(['2021-03-01'])
    );
  });

  it('accepts an end filter and computes the exclusive upper bound', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/timeseries?end=2021-11');
    expect(res.status).toBe(200);
    expect(mockDb.query).toHaveBeenCalledWith(
      expect.stringContaining('sales.date <'),
      expect.arrayContaining(['2021-12-01'])
    );
  });

  it('handles December end correctly (rolls over to next year)', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/sales/timeseries?end=2021-12');
    expect(res.status).toBe(200);
    expect(mockDb.query).toHaveBeenCalledWith(
      expect.anything(),
      expect.arrayContaining(['2022-01-01'])
    );
  });

  it('returns 400 when user_id and group_id are both provided', async () => {
    const res = await request(app).get('/sales/timeseries?user_id=1&group_id=2');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('group_id');
  });

  it('returns 400 when start is after end', async () => {
    const res = await request(app).get('/sales/timeseries?start=2021-12&end=2021-01');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('end');
  });

  it('returns 400 for an invalid month format', async () => {
    const res = await request(app).get('/sales/timeseries?start=2021-6');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('start');
  });
});

// ─── /analytics/users/summary ────────────────────────────────────────────────

describe('GET /analytics/users/summary', () => {
  const rows = [{
    user_id: 1, name: 'Alice', role: 'Admin',
    total_revenue: '50000', average_revenue: '5000',
    sale_count: '10', pct_of_total: '25.0', rank: '1',
  }];

  it('returns user analytics', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/analytics/users/summary');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('accepts a role filter', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/analytics/users/summary?role=Admin');
    expect(res.status).toBe(200);
    expect(mockDb.query).toHaveBeenCalledWith(
      expect.stringContaining('u.role = ANY'),
      expect.arrayContaining([['Admin']])
    );
  });

  it('returns 400 when start is after end', async () => {
    const res = await request(app).get('/analytics/users/summary?start=2021-06&end=2021-01');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('end');
  });

  it('returns 400 for an invalid role value', async () => {
    const res = await request(app).get('/analytics/users/summary?role=Unknown');
    expect(res.status).toBe(400);
    expect(res.body.param).toBe('role');
  });
});

// ─── /analytics/groups/summary ───────────────────────────────────────────────

describe('GET /analytics/groups/summary', () => {
  const rows = [{
    group_id: 1, group_name: 'Northeast',
    total_revenue: '200000', average_revenue_per_sale: '10000',
    sale_count: '20', agent_count: '5', average_revenue_per_agent: '40000',
  }];

  it('returns group analytics', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/analytics/groups/summary');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('returns 400 when start is after end', async () => {
    const res = await request(app).get('/analytics/groups/summary?start=2021-06&end=2021-01');
    expect(res.status).toBe(400);
  });
});

// ─── /analytics/roles/summary ────────────────────────────────────────────────

describe('GET /analytics/roles/summary', () => {
  const rows = [{
    role: 'Admin', total_revenue: '100000', average_revenue: '10000',
    sale_count: '10', agent_count: '3', pct_of_total: '50.0',
  }];

  it('returns role analytics', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/analytics/roles/summary');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  it('accepts start and end filters', async () => {
    mockDb.query.mockResolvedValue({ rows });

    const res = await request(app).get('/analytics/roles/summary?start=2021-01&end=2021-06');
    expect(res.status).toBe(200);
    expect(mockDb.query).toHaveBeenCalledWith(
      expect.stringContaining('s.date >='),
      expect.arrayContaining(['2021-01-01'])
    );
  });

  it('returns 400 when start is after end', async () => {
    const res = await request(app).get('/analytics/roles/summary?start=2021-12&end=2021-01');
    expect(res.status).toBe(400);
  });
});
