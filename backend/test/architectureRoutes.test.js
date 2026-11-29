import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/modules/identity/User.js';
import { Architecture } from '../src/modules/architecture/Architecture.js';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/archify_test';

const sampleGraph = {
  name: 'URL Shortener',
  description: 'Minimal test graph',
  nodes: [
    { id: 'n1', position: { x: 0, y: 0 }, data: { label: 'App Server', type: 'appServer' } },
    { id: 'n2', position: { x: 240, y: 0 }, data: { label: 'Primary DB', type: 'database' } }
  ],
  edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
};

async function registerAgent(email, name = 'Test Engineer') {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name, email, password: 'Password123!' });
  assert.equal(res.status, 201);
  return agent;
}

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Architecture.deleteMany({})]);
});

after(async () => {
  await Promise.all([User.deleteMany({}), Architecture.deleteMany({})]);
  await mongoose.disconnect();
});

test('creates, lists, gets, updates, and deletes an architecture', async () => {
  const agent = await registerAgent('owner@example.com');

  const created = await agent.post('/api/architectures').send(sampleGraph);
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'success');
  const id = created.body.architecture._id;
  assert.ok(id);

  const list = await agent.get('/api/architectures');
  assert.equal(list.status, 200);
  assert.equal(list.body.architectures.length, 1);
  assert.equal(list.body.architectures[0].nodeCount, 2);

  const fetched = await agent.get(`/api/architectures/${id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.architecture.name, 'URL Shortener');

  const updated = await agent.patch(`/api/architectures/${id}`).send({ name: 'URL Shortener v2' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.architecture.name, 'URL Shortener v2');

  const deleted = await agent.delete(`/api/architectures/${id}`);
  assert.equal(deleted.status, 200);

  const afterDelete = await agent.get(`/api/architectures/${id}`);
  assert.equal(afterDelete.status, 404);
});

test('returns 404 when accessing, updating, or deleting another user architecture', async () => {
  const owner = await registerAgent('owner2@example.com');
  const other = await registerAgent('other@example.com');

  const created = await owner.post('/api/architectures').send(sampleGraph);
  const id = created.body.architecture._id;

  const otherList = await other.get('/api/architectures');
  assert.equal(otherList.status, 200);
  assert.equal(otherList.body.architectures.length, 0);

  assert.equal((await other.get(`/api/architectures/${id}`)).status, 404);
  assert.equal((await other.patch(`/api/architectures/${id}`).send({ name: 'Hijacked' })).status, 404);
  assert.equal((await other.delete(`/api/architectures/${id}`)).status, 404);
});

test('returns 400 on invalid create or update payload', async () => {
  const agent = await registerAgent('badpayload@example.com');

  const badCreate = await agent.post('/api/architectures').send({
    name: '',
    nodes: [],
    edges: []
  });
  assert.equal(badCreate.status, 400);

  const badEdge = await agent.post('/api/architectures').send({
    name: 'Broken Edge',
    nodes: [{ id: 'n1', position: { x: 0, y: 0 }, data: {} }],
    edges: [{ id: 'e1', source: 'n1', target: 'missing' }]
  });
  assert.equal(badEdge.status, 400);

  const created = await agent.post('/api/architectures').send(sampleGraph);
  const badPatch = await agent
    .patch(`/api/architectures/${created.body.architecture._id}`)
    .send({ name: '   ' });
  assert.equal(badPatch.status, 400);
});
