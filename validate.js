'use strict';

const ROLES = ['Call Center Agent', 'Retail Agent', 'Admin', 'Agent'];

function parsePositiveInt(key, val) {
  const n = Number(String(val).trim());
  if (!Number.isInteger(n) || n <= 0) {
    throw { param: key, error: `invalid value for '${key}': expected a positive integer` };
  }
  return n;
}

function parsePositiveIntList(key, val) {
  return String(val).split(',').map(p => {
    const n = Number(p.trim());
    if (!Number.isInteger(n) || n <= 0) {
      throw { param: key, error: `invalid value for '${key}': expected comma-separated positive integers, got '${p.trim()}'` };
    }
    return n;
  });
}

function parseMonth(key, val) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(val).trim())) {
    throw { param: key, error: `invalid value for '${key}': expected YYYY-MM format (e.g. 2021-06)` };
  }
  return String(val).trim();
}

function parseDateList(key, val) {
  return String(val).split(',').map(p => {
    const d = p.trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d)) {
      throw { param: key, error: `invalid value for '${key}': expected YYYY-MM-DD format, got '${d}'` };
    }
    return d;
  });
}

function parseStringList(key, val) {
  const parts = String(val).split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw { param: key, error: `invalid value for '${key}': must not be empty` };
  }
  return parts;
}

function parseEnumList(key, val, allowedValues) {
  const parts = String(val).split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw { param: key, error: `invalid value for '${key}': must not be empty` };
  }
  for (const p of parts) {
    if (!allowedValues.includes(p)) {
      throw { param: key, error: `invalid value for '${key}': '${p}' is not recognised. Valid values: ${allowedValues.join(', ')}` };
    }
  }
  return parts;
}

// Cross-field rule: start must not be after end
function startBeforeEnd(validated) {
  if (validated.start && validated.end && validated.start > validated.end) {
    throw { param: 'end', error: `'end' (${validated.end}) must not be before 'start' (${validated.start})` };
  }
}

// Cross-field rule factory: two params cannot both be present
function mutuallyExclusive(a, b) {
  return (validated) => {
    if (validated[a] !== undefined && validated[b] !== undefined) {
      throw { param: b, error: `'${a}' and '${b}' cannot be used together` };
    }
  };
}

function validate(schema, crossFieldRules = []) {
  return (req, res, next) => {
    const validated = {};
    try {
      for (const [key, spec] of Object.entries(schema)) {
        const raw = req.query[key];
        if (raw === undefined || raw === '') {
          if (spec.required) {
            throw { param: key, error: `'${key}' is required` };
          }
          continue;
        }
        switch (spec.type) {
          case 'positiveInt':
            validated[key] = parsePositiveInt(key, raw);
            break;
          case 'positiveIntList':
            validated[key] = parsePositiveIntList(key, raw);
            break;
          case 'month':
            validated[key] = parseMonth(key, raw);
            break;
          case 'dateList':
            validated[key] = parseDateList(key, raw);
            break;
          case 'stringList':
            validated[key] = parseStringList(key, raw);
            break;
          case 'enumList':
            validated[key] = parseEnumList(key, raw, spec.values);
            break;
          default:
            throw new Error(`Unknown validator type: ${spec.type}`);
        }
      }
      for (const rule of crossFieldRules) {
        rule(validated);
      }
    } catch (err) {
      if (err.param) {
        return res.status(400).json({ error: err.error, param: err.param });
      }
      throw err;
    }
    req.validated = validated;
    next();
  };
}

module.exports = { validate, startBeforeEnd, mutuallyExclusive, ROLES };
