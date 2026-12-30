import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { retryDelay } from '../src/config/database.js';
import { seed } from '../src/scripts/seed.js';
import { forget } from '../src/utils/memory.js';
import { startFakeMongo } from './support/fakeMongo.js';

const everyone = JSON.parse(fs.readFileSync('public/json/fullplayers25.json', 'utf8'));
let mongo;
let server;
let base;

before(async () => {
  mongo = await startFakeMongo();
  await mongoose.connect(mongo.uri, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.asPromise();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  await seed(everyone);
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(() => {
  forget();
  mongo.asked.length = 0;
});

const players = async (query = '') => (await fetch(`${base}/api/players${query}`)).json();
const documentsRead = () => mongo.asked.reduce((total, { documents }) => total + documents, 0);

test('asking again for the same players does not reach the database', async () => {
  const [first, ...others] = await Promise.all(Array.from({ length: 5 }, () => players()));
  assert.equal(first.length, everyone.length);
  assert.match(first[0].teamId.name, /^Team /);
  for (const other of others) assert.deepEqual(other, first);
  await players();
  assert.deepEqual(mongo.asked.map(({ command, collection }) => `${command} ${collection}`).sort(), ['find leagues', 'find players', 'find teams']);
});

test('what an administrator adds, changes or deletes is seen straight away', async () => {
  const send = (path, method, body, cookie = '') => fetch(base + path, { method, headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body) });
  const account = { name: 'Ana', lastName: 'Ruiz', email: 'ana@example.com', password: 'not-a-real-password' };
  await send('/api/auth/register', 'POST', account); // the first one to register is the administrator
  const cookie = (await send('/api/auth/login', 'POST', account)).headers.get('set-cookie').split(';')[0];

  const [one] = await players('?name=Hickey');
  await send(`/api/players/${one._id}`, 'PUT', { name: 'Someone Else' }, cookie);
  assert.deepEqual(await players('?name=Hickey'), []);
  assert.equal((await players('?name=someone'))[0]._id, one._id);

  assert.equal((await players()).length, everyone.length);
  await send('/api/players', 'POST', { name: 'New Player', teamId: one.teamId._id, leagueId: one.leagueId._id }, cookie);
  assert.equal((await players()).length, everyone.length + 1);
  const [added] = await players('?name=new player');
  assert.equal(added.id, Math.max(...everyone.map(({ id }) => id)) + 1);
  await send(`/api/players/${added._id}`, 'DELETE', {}, cookie);
  assert.equal((await players()).length, everyone.length);
});

test('the forms read their teams and leagues once', async () => {
  const cookie = (await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'ana@example.com', password: 'not-a-real-password' }) })).headers.get('set-cookie').split(';')[0];
  const [one] = await players('?limit=1');
  mongo.asked.length = 0;
  for (const path of ['/admin/players/new', '/admin/players/new', `/admin/players/edit/${one._id}`]) {
    const page = await fetch(base + path, { headers: { cookie } });
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Team 236/);
  }
  assert.equal(mongo.asked.filter(({ documents }) => documents > 1).length, 2);
});

test('the last player is read alone, not with all the others', async () => {
  const last = Math.max(...everyone.map(({ id }) => id));
  assert.deepEqual((await players('?sortBy=id&order=desc&limit=1')).map(({ id }) => id), [last]);
  assert.equal(documentsRead(), 3); // the player, the team and the league
});

test('what is searched for is taken literally', async () => {
  assert.deepEqual(await players('?name=(('), []);
  assert.deepEqual(await players('?name=.*'), []);
  assert.deepEqual(await players('?team=nobody'), []);
  assert.ok((await players('?team=team 236&position=GK')).every(({ position }) => position === 'GK'));
});

test('seeding takes a handful of writes, and none at all if the data is wrong', async () => {
  await seed(everyone);
  assert.deepEqual(mongo.asked.map(({ command, collection }) => `${command} ${collection}`), ['delete leagues', 'insert leagues', 'delete teams', 'insert teams', 'delete players', 'insert players']);
  assert.equal(mongo.collections.players.length, everyone.length);

  mongo.asked.length = 0;
  await assert.rejects(seed([...everyone, { ...everyone[0], number: 1000 }]));
  assert.deepEqual(mongo.asked, []);
});

test('a database that is down is asked less and less often', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 50].map((attempt) => retryDelay(attempt) / 1000), [15, 30, 60, 120, 240, 300, 300]);
});
