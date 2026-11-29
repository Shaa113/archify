import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/modules/identity/User.js';
import { Architecture } from '../src/modules/architecture/Architecture.js';
import { AnalysisRun } from '../src/modules/architecture/AnalysisRun.js';
import { SimulationRun } from '../src/modules/simulation/SimulationRun.js';
import { Blueprint } from '../src/modules/ai/Blueprint.js';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/archify_test';

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Architecture.deleteMany({}),
    AnalysisRun.deleteMany({}),
    SimulationRun.deleteMany({}),
    Blueprint.deleteMany({})
  ]);
});

after(async () => {
  await Promise.all([
    User.deleteMany({}),
    Architecture.deleteMany({}),
    AnalysisRun.deleteMany({}),
    SimulationRun.deleteMany({}),
    Blueprint.deleteMany({})
  ]);
  await mongoose.disconnect();
});

test('health, ready, route catalog, X-Request-Id, and 404 envelope work', async () => {
  const health = await request(app).get('/health');
  assert.equal(health.status, 200);
  assert.ok(health.headers['x-request-id']);

  const ready = await request(app).get('/ready');
  assert.equal(ready.status, 200);
  assert.equal(ready.body.database, 'connected');

  const catalog = await request(app).get('/api/meta/routes');
  assert.equal(catalog.status, 200);
  assert.ok(Array.isArray(catalog.body.routes) && catalog.body.routes.length > 10);

  const missing = await request(app).get('/api/does-not-exist');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.code, 'NOT_FOUND');
});

test('auth lifecycle, preferences, dashboard summary, and cascade account deletion work', async () => {
  const agent = request.agent(app);

  const reg = await agent.post('/api/auth/register').send({
    name: 'Full Flow',
    email: 'flow@example.com',
    password: 'Password123!'
  });
  assert.equal(reg.status, 201);
  const userId = reg.body.user.id;

  const dup = await agent.post('/api/auth/register').send({
    name: 'Dup',
    email: 'flow@example.com',
    password: 'Password123!'
  });
  assert.equal(dup.status, 409);

  const badLogin = await request(app).post('/api/auth/login').send({
    email: 'flow@example.com',
    password: 'WrongPassword!'
  });
  assert.equal(badLogin.status, 401);

  const prefs = await agent.patch('/api/auth/preferences').send({
    theme: 'dark',
    defaultSimulationRps: 4000
  });
  assert.equal(prefs.status, 200);
  assert.equal(prefs.body.preferences.theme, 'dark');

  const arch = await agent.post('/api/architectures').send({
    name: 'Flow Arch',
    nodes: [
      { id: 'c', position: { x: 0, y: 0 }, data: { type: 'client' } },
      { id: 'app', position: { x: 100, y: 0 }, data: { type: 'appServer' } },
      { id: 'db', position: { x: 200, y: 0 }, data: { type: 'database' } }
    ],
    edges: [{ id: 'e1', source: 'c', target: 'app' }, { id: 'e2', source: 'app', target: 'db' }]
  });
  const archId = arch.body.architecture._id;

  await agent.post('/api/simulations').send({
    architectureId: archId,
    incomingRps: 1000,
    durationSeconds: 60,
    serverCapacityRps: 1000,
    serverInstances: 2,
    databaseCapacityQps: 2000,
    cacheHitRatePercent: 50,
    queriesPerRequest: 1
  });
  await agent.post(`/api/architectures/${archId}/analyze`);
  await Blueprint.create({ userId, projectName: 'BP', description: 'D', version: 1, architecture: { ok: true } });

  const summary = await agent.get('/api/dashboard/summary');
  assert.equal(summary.status, 200);
  assert.equal(summary.body.summary.architectureCount, 1);
  assert.equal(summary.body.summary.simulationCount, 1);
  assert.equal(summary.body.summary.analysisCount, 1);
  assert.equal(summary.body.summary.blueprintCount, 1);

  const del = await agent.delete('/api/auth/account').send({ password: 'Password123!' });
  assert.equal(del.status, 200);

  assert.equal(await User.countDocuments({ _id: userId }), 0);
  assert.equal(await Architecture.countDocuments({ userId }), 0);
  assert.equal(await SimulationRun.countDocuments({ userId }), 0);
  assert.equal(await AnalysisRun.countDocuments({ userId }), 0);
  assert.equal(await Blueprint.countDocuments({ userId }), 0);
});
