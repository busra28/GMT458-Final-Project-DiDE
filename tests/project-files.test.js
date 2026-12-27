'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('environment example contains mandatory DiDE startup settings', () => {
  const env = read('.env.example');
  for (const key of ['PGUSER=', 'PGPASSWORD=', 'PGDATABASE=', 'EMAIL_ENCRYPTION_KEY=', 'CASE_STUDY=', 'restrictGNSS=']) {
    assert.ok(env.includes(key), `Missing ${key} in .env.example`);
  }
});

test('Docker Compose contains the application and PostGIS database services', () => {
  const compose = read('docker-compose.yml');
  assert.match(compose, /postgis\/postgis:/);
  assert.match(compose, /^  app:/m);
  assert.match(compose, /^  db:/m);
  assert.match(compose, /service_healthy/);
});

test('performance migration adds geography GiST index for the nearby query', () => {
  const migration = read('docs/initial_setup/5_performance_indexes.sql');
  assert.match(migration, /USING\s+GIST\s*\(\(geom::geography\)\)/i);
  assert.match(migration, /event_created_by_created_at_idx/);
});

test('README is free of unresolved merge-conflict markers', () => {
  const readme = read('README.md');
  assert.doesNotMatch(readme, /^<<<<<<<|^=======|^>>>>>>>/m);
});
