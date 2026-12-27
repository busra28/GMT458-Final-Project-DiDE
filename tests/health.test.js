'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHealthHandlers } = require('../src/health');

function responseMock() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
}

test('liveness returns alive without querying the database', async () => {
  const pool = { query: async () => { throw new Error('must not be called'); } };
  const { live } = createHealthHandlers(pool);
  const res = responseMock();

  await live({}, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { status: 'alive', service: 'dide' });
});

test('readiness returns ready when PostgreSQL and PostGIS respond', async () => {
  const pool = {
    query: async (sql) => {
      assert.match(sql, /postgis_full_version/i);
      return { rowCount: 1, rows: [{ database_ok: 1, postgis_version: 'POSTGIS mock version' }] };
    },
  };
  const { ready } = createHealthHandlers(pool);
  const res = responseMock();

  await ready({}, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    status: 'ready',
    checks: { database: 'ok', postgis: 'ok' },
  });
});

test('readiness returns 503 without leaking database errors', async () => {
  const pool = { query: async () => { throw new Error('secret host/password details'); } };
  const { ready } = createHealthHandlers(pool);
  const res = responseMock();

  await ready({}, res);

  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.body, {
    status: 'not_ready',
    checks: { database: 'unavailable', postgis: 'unavailable' },
  });
  assert.doesNotMatch(JSON.stringify(res.body), /secret|password|host/i);
});
