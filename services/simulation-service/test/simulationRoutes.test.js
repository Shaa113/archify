import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/simulation_test';
const INTERNAL_KEY = 'test_internal_key_123456';

let mockArchServer;
let mockArchStore = new Map();

// Start tiny stub HTTP server for architecture-service BEFORE importing app/env
await new Promise((resolve) => {
  mockArchServer = http.createServer((req, res) => {
    if (req.headers['x-internal-key'] !== INTERNAL_KEY) {
      res.writeHead(403, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'error' }));
      return;
    }
    const id = req.url.split('/').pop();
    const userId = req.headers['x-user-id'];
    const arch = mockArchStore.get(id);
    if (!arch || arch.userId !== userId) {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'error', message: 'Not found' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'success', architecture: arch }));
  });
  mockArchServer.listen(0, '127.0.0.1', resolve);
});

const { port } = mockArchServer.address();
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DB_URL;
process.env.INTERNAL_API_KEY = INTERNAL_KEY;
process.env.ARCHITECTURE_SERVICE_URL = `http://127.0.0.1:${port}`;

const { app } = await import('../src/app.js');
const { SimulationRun } = await import('../src/models/SimulationRun.js');

const validInputs = {
  incomingRps: 2500,
  durationSeconds: 60,
  serverCapacityRps: 800,
  serverInstances: 4,
  databaseCapacityQps: 1800,
  cacheHitRatePercent: 85,
  queriesPerRequest: 1
};

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  mockArchStore = new Map();
  await SimulationRun.deleteMany({});
});

after(async () => {
  await SimulationRun.deleteMany({});
  await mongoose.disconnect();
  mockArchServer.close();
});

test('rejects calls without internal key and runs/lists/deletes simulations via internal key', async () => {
  const noKey = await request(app).get('/api/simulations');
  assert.equal(noKey.status, 403);

  const archId = new mongoose.Types.ObjectId().toString();
  mockArchStore.set(archId, {
    _id: archId,
    userId: 'user-1',
    name: 'Test Arch',
    nodes: [
      { id: 'app', position: { x: 0, y: 0 }, data: { type: 'appServer' } },
      { id: 'db', position: { x: 100, y: 0 }, data: { type: 'database' } }
    ],
    edges: [{ id: 'e1', source: 'app', target: 'db' }]
  });

  const created = await request(app)
    .post('/api/simulations')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'user-1')
    .send({ architectureId: archId, ...validInputs });
  assert.equal(created.status, 201);
  assert.equal(created.body.run.results.throughputRps, 1800);

  const otherUser = await request(app)
    .post('/api/simulations')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'user-2')
    .send({ architectureId: archId, ...validInputs });
  assert.equal(otherUser.status, 404);

  const del = await request(app)
    .delete(`/internal/simulations/by-architecture/${archId}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'user-1');
  assert.equal(del.status, 200);
  assert.equal(del.body.deletedCount, 1);
});
