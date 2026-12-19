import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import app from '../src/app.js';

let server;
let base;

before(async () => {
  // No MongoDB here on purpose: the game must still be served.
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test('health answers while the database is down', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok', db: 'down' });
});

test('the game page and its data are served without the database', async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Who Are Ya/);
  const data = await fetch(`${base}/json/solution25.json`);
  assert.equal(data.status, 200);
});

test('database routes answer 503 instead of hanging', async () => {
  for (const path of ['/api/players', '/login', '/admin']) {
    const res = await fetch(`${base}${path}`, { redirect: 'manual' });
    assert.equal(res.status, 503, path);
  }
});

test('every nationality has a flag file with the exact name rows.js asks for', () => {
  const players = JSON.parse(fs.readFileSync('public/json/fullplayers25.json', 'utf8'));
  const flags = new Set(fs.readdirSync('public/images/flags'));
  const missing = [...new Set(players.map((p) => p.nationality))].filter(
    (n) => !flags.has(`${n.replace(/ /g, '_')}.svg`),
  );
  assert.deepEqual(missing, []);
});
