import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/modules/identity/User.js';
import { Architecture } from '../src/modules/architecture/Architecture.js';
import { SimulationRun } from '../src/modules/simulation/SimulationRun.js';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/archify_test';

const validInputs = {
  incomingRps: 2500,
  durationSeconds: 60,
  serverCapacityRps: 800,
  serverInstances: 4,
  databaseCapacityQps: 1800,
  cacheHitRatePercent: 85,
  queriesPerRequest: 1
};

async function registerAgent(email) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Sim Tester', email, password: 'Password123!' });
  assert.equal(res.status, 201);
  return agent;
}

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Architecture.deleteMany({}), SimulationRun.deleteMany({})]);
});

after(async () => {
  await Promise.all([User.deleteMany({}), Architecture.deleteMany({}), SimulationRun.deleteMany({})]);
  await mongoose.disconnect();
});

test('POST /api/simulations persists a run and lists history', async () => {
  const agent = await registerAgent('sim-ok@example.com');
  const arch = await agent.post('/api/architectures').send({
    name: 'Sim Arch',
    nodes: [
      { id: 'app', position: { x: 0, y: 0 }, data: { type: 'appServer', label: 'App' } },
      { id: 'db', position: { x: 200, y: 0 }, data: { type: 'database', label: 'DB' } }
    ],
    edges: [{ id: 'e1', source: 'app', target: 'db' }]
  });
  const archId = arch.body.architecture._id;

  const sim = await agent.post('/api/simulations').send({ architectureId: archId, ...validInputs });
  assert.equal(sim.status, 201);
  assert.equal(sim.body.run.results.throughputRps, 1800);

  const hist = await agent.get(`/api/simulations?architectureId=${archId}`);
  assert.equal(hist.status, 200);
  assert.equal(hist.body.runs.length, 1);
});

test('POST /api/simulations returns 400 on invalid inputs, 422 on missing app/db or unreachable db, and 404 for another user', async () => {
  const owner = await registerAgent('sim-owner@example.com');
  const other = await registerAgent('sim-other@example.com');

  const noDbArch = await owner.post('/api/architectures').send({
    name: 'No DB',
    nodes: [{ id: 'app', position: { x: 0, y: 0 }, data: { type: 'appServer' } }],
    edges: []
  });
  const unreachArch = await owner.post('/api/architectures').send({
    name: 'Unreachable DB',
    nodes: [
      { id: 'app', position: { x: 0, y: 0 }, data: { type: 'appServer' } },
      { id: 'db', position: { x: 200, y: 0 }, data: { type: 'database' } }
    ],
    edges: []
  });

  const badInputs = await owner.post('/api/simulations').send({
    architectureId: noDbArch.body.architecture._id,
    ...validInputs,
    incomingRps: -10
  });
  assert.equal(badInputs.status, 400);

  assert.equal(
    (await owner.post('/api/simulations').send({ architectureId: noDbArch.body.architecture._id, ...validInputs })).status,
    422
  );
  assert.equal(
    (await owner.post('/api/simulations').send({ architectureId: unreachArch.body.architecture._id, ...validInputs })).status,
    422
  );
  assert.equal(
    (await other.post('/api/simulations').send({ architectureId: unreachArch.body.architecture._id, ...validInputs })).status,
    404
  );
});
