'use strict';

const { validate, startBeforeEnd, mutuallyExclusive, ROLES } = require('../validate');

function makeReq(query = {}) {
  return { query };
}

function makeRes() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

function run(schema, query, crossFieldRules = []) {
  const req = makeReq(query);
  const res = makeRes();
  const next = jest.fn();
  validate(schema, crossFieldRules)(req, res, next);
  return { req, res, next };
}

describe('validate — positiveInt', () => {
  const schema = { limit: { type: 'positiveInt' } };

  it('parses a valid integer', () => {
    const { req, next } = run(schema, { limit: '10' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.limit).toBe(10);
  });

  it('is undefined when not provided', () => {
    const { req, next } = run(schema, {});
    expect(next).toHaveBeenCalled();
    expect(req.validated.limit).toBeUndefined();
  });

  it('rejects zero', () => {
    const { res, next } = run(schema, { limit: '0' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ param: 'limit' }));
  });

  it('rejects negative numbers', () => {
    const { res, next } = run(schema, { limit: '-3' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects floats', () => {
    const { res, next } = run(schema, { limit: '1.5' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects non-numeric strings', () => {
    const { res, next } = run(schema, { limit: 'abc' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('validate — positiveIntList', () => {
  const schema = { id: { type: 'positiveIntList' } };

  it('parses a single value into an array', () => {
    const { req, next } = run(schema, { id: '3' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.id).toEqual([3]);
  });

  it('parses comma-separated values', () => {
    const { req, next } = run(schema, { id: '1,2,3' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.id).toEqual([1, 2, 3]);
  });

  it('trims whitespace around commas', () => {
    const { req, next } = run(schema, { id: '1, 2 , 3' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.id).toEqual([1, 2, 3]);
  });

  it('rejects a list containing a negative number', () => {
    const { res, next } = run(schema, { id: '1,-2' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects a list containing a non-numeric entry', () => {
    const { res, next } = run(schema, { id: '1,abc' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('validate — month', () => {
  const schema = { start: { type: 'month' } };

  it('accepts a valid YYYY-MM string', () => {
    const { req, next } = run(schema, { start: '2021-06' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.start).toBe('2021-06');
  });

  it('accepts January (month 01)', () => {
    const { next } = run(schema, { start: '2021-01' });
    expect(next).toHaveBeenCalled();
  });

  it('accepts December (month 12)', () => {
    const { next } = run(schema, { start: '2021-12' });
    expect(next).toHaveBeenCalled();
  });

  it('rejects month 00', () => {
    const { res, next } = run(schema, { start: '2021-00' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects month 13', () => {
    const { res, next } = run(schema, { start: '2021-13' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects a single-digit month (missing padding)', () => {
    const { res, next } = run(schema, { start: '2021-6' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects a full date string (YYYY-MM-DD)', () => {
    const { res, next } = run(schema, { start: '2021-06-01' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('validate — dateList', () => {
  const schema = { date: { type: 'dateList' } };

  it('accepts a single valid date', () => {
    const { req, next } = run(schema, { date: '2021-06-15' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.date).toEqual(['2021-06-15']);
  });

  it('accepts comma-separated dates', () => {
    const { req, next } = run(schema, { date: '2021-06-15,2021-07-01' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.date).toEqual(['2021-06-15', '2021-07-01']);
  });

  it('rejects a date with single-digit month', () => {
    const { res, next } = run(schema, { date: '2021-6-15' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects a YYYY-MM string (missing day)', () => {
    const { res, next } = run(schema, { date: '2021-06' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('validate — stringList', () => {
  const schema = { name: { type: 'stringList' } };

  it('parses a single name', () => {
    const { req, next } = run(schema, { name: 'Alice' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.name).toEqual(['Alice']);
  });

  it('parses comma-separated names', () => {
    const { req, next } = run(schema, { name: 'Alice,Bob' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.name).toEqual(['Alice', 'Bob']);
  });
});

describe('validate — enumList', () => {
  const schema = { role: { type: 'enumList', values: ROLES } };

  it('accepts a valid role', () => {
    const { req, next } = run(schema, { role: 'Admin' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.role).toEqual(['Admin']);
  });

  it('accepts multiple valid roles', () => {
    const { req, next } = run(schema, { role: 'Admin,Agent' });
    expect(next).toHaveBeenCalled();
    expect(req.validated.role).toEqual(['Admin', 'Agent']);
  });

  it('rejects an unknown role', () => {
    const { res, next } = run(schema, { role: 'Unknown' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects a mix of valid and invalid roles', () => {
    const { res, next } = run(schema, { role: 'Admin,Unknown' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('contains the expected role values', () => {
    expect(ROLES).toContain('Call Center Agent');
    expect(ROLES).toContain('Retail Agent');
    expect(ROLES).toContain('Admin');
    expect(ROLES).toContain('Agent');
  });
});

describe('cross-field rule — startBeforeEnd', () => {
  const schema = { start: { type: 'month' }, end: { type: 'month' } };
  const rules = [startBeforeEnd];

  it('accepts start before end', () => {
    const { next } = run(schema, { start: '2021-01', end: '2021-06' }, rules);
    expect(next).toHaveBeenCalled();
  });

  it('accepts equal start and end', () => {
    const { next } = run(schema, { start: '2021-06', end: '2021-06' }, rules);
    expect(next).toHaveBeenCalled();
  });

  it('rejects start after end', () => {
    const { res, next } = run(schema, { start: '2021-12', end: '2021-01' }, rules);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ param: 'end' }));
  });

  it('passes when only start is given', () => {
    const { next } = run(schema, { start: '2021-06' }, rules);
    expect(next).toHaveBeenCalled();
  });

  it('passes when only end is given', () => {
    const { next } = run(schema, { end: '2021-06' }, rules);
    expect(next).toHaveBeenCalled();
  });

  it('passes when neither is given', () => {
    const { next } = run(schema, {}, rules);
    expect(next).toHaveBeenCalled();
  });
});

describe('cross-field rule — mutuallyExclusive', () => {
  const schema = { user_id: { type: 'positiveInt' }, group_id: { type: 'positiveInt' } };
  const rules = [mutuallyExclusive('user_id', 'group_id')];

  it('accepts when only user_id is provided', () => {
    const { next } = run(schema, { user_id: '1' }, rules);
    expect(next).toHaveBeenCalled();
  });

  it('accepts when only group_id is provided', () => {
    const { next } = run(schema, { group_id: '2' }, rules);
    expect(next).toHaveBeenCalled();
  });

  it('accepts when neither is provided', () => {
    const { next } = run(schema, {}, rules);
    expect(next).toHaveBeenCalled();
  });

  it('rejects when both are provided', () => {
    const { res, next } = run(schema, { user_id: '1', group_id: '2' }, rules);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ param: 'group_id' }));
  });
});
