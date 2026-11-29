import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/modules/identity/User.js';
import { Architecture } from '../src/modules/architecture/Architecture.js';
import { AnalysisRun } from '../src/modules/architecture/AnalysisRun.js';
import { analyzeArchitecture } from '../src/modules/architecture/analyzerService.js';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/archify_test';

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Architecture.deleteMany({}), AnalysisRun.deleteMany({})]);
});

after(async () => {
  await Promise.all([User.deleteMany({}), Architecture.deleteMany({}), AnalysisRun.deleteMany({})]);
  await mongoose.disconnect();
});

test('analyzeArchitecture produces structural + simulation-backed findings', () => {
  const arch = {
    nodes: [
      { id: 'c', position: { x: 0, y: 0 }, data: { type: 'client', label: 'Client' } },
      { id: 'app', position: { x: 100, y: 0 }, data: { type: 'appServer', label: 'App' } },
      { id: 'db', position: { x: 200, y: 0 }, data: { type: 'database', label: 'DB' } }
    ],
    edges: [{ id: 'e1', source: 'c', target: 'app' }, { id: 'e2', source: 'app', target: 'db' }]
  };
  const simRun = {
    createdAt: new Date(),
    inputs: { incomingRps: 3000 },
    results: {
      throughputRps: 1800,
      rejectedRequestsRps: 1200,
      estimatedP95LatencyMs: 500,
      bottleneck: 'Database',
      assumptions: ['Simple queue model']
    }
  };
  const result = analyzeArchitecture(arch, simRun);
  const ruleIds = result.findings.map((f) => f.ruleId);
  assert.ok(ruleIds.includes('DB_WITHOUT_CACHE'));
  assert.ok(ruleIds.includes('SIM_REJECTED_REQUESTS'));
  assert.ok(ruleIds.includes('SIM_BOTTLENECK'));
});

test('analyzer endpoints run, fetch latest, history, by id, and persist reviews', async () => {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.com', password: 'Password123!' });
  const arch = await agent.post('/api/architectures').send({
    name: 'Analyzable',
    nodes: [
      { id: 'c', position: { x: 0, y: 0 }, data: { type: 'client', label: 'Client' } },
      { id: 'app', position: { x: 100, y: 0 }, data: { type: 'appServer', label: 'App' } },
      { id: 'db', position: { x: 200, y: 0 }, data: { type: 'database', label: 'DB' } }
    ],
    edges: [{ id: 'e1', source: 'c', target: 'app' }, { id: 'e2', source: 'app', target: 'db' }]
  });
  const archId = arch.body.architecture._id;

  const created = await agent.post(`/api/architectures/${archId}/analyze`);
  assert.equal(created.status, 201);
  assert.ok(created.body.id);

  const latest = await agent.get(`/api/architectures/${archId}/analysis`);
  assert.equal(latest.status, 200);
  assert.equal(latest.body.id, created.body.id);

  const hist = await agent.get(`/api/architectures/${archId}/analysis/history`);
  assert.equal(hist.status, 200);
  assert.equal(hist.body.length, 1);

  const byId = await agent.get(`/api/analysis/${created.body.id}`);
  assert.equal(byId.status, 200);

  const findingId = created.body.findings[0].id;
  const reviewed = await agent.patch(`/api/analysis/${created.body.id}/reviews`).send({ findingId, state: 'reviewed' });
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.body.reviews[findingId], 'reviewed');
});
