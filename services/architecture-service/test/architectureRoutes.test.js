import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/architecture_test';
const INTERNAL_KEY = 'test_internal_key_123456';
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DB_URL;
process.env.INTERNAL_API_KEY = INTERNAL_KEY;

const { app } = await import('../src/app.js');
const { Architecture } = await import('../src/modules/architecture/Architecture.js');

const sampleGraph = {
  name: 'URL Shortener',
  description: 'Minimal test graph',
  nodes: [
    { id: 'n1', position: { x: 0, y: 0 }, data: { label: 'App Server', type: 'appServer' } },
    { id: 'n2', position: { x: 240, y: 0 }, data: { label: 'Primary DB', type: 'database' } }
  ],
  edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
};

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Architecture.deleteMany({});
});

after(async () => {
  await Architecture.deleteMany({});
  await mongoose.disconnect();
});

test('creates, lists, gets, updates, and deletes an architecture', async () => {
  const created = await request(app)
    .post('/api/architectures')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-1')
    .send(sampleGraph);
  assert.equal(created.status, 201);
  const id = created.body.architecture._id;

  const list = await request(app)
    .get('/api/architectures')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-1');
  assert.equal(list.status, 200);
  assert.equal(list.body.architectures.length, 1);

  const fetched = await request(app)
    .get(`/api/architectures/${id}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-1');
  assert.equal(fetched.status, 200);

  const updated = await request(app)
    .patch(`/api/architectures/${id}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-1')
    .send({ name: 'URL Shortener v2' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.architecture.name, 'URL Shortener v2');

  const deleted = await request(app)
    .delete(`/api/architectures/${id}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-1');
  assert.equal(deleted.status, 200);

  const afterDelete = await request(app)
    .get(`/api/architectures/${id}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-1');
  assert.equal(afterDelete.status, 404);
});

test('returns 404 for another user architecture and 400 on invalid payload', async () => {
  const created = await request(app)
    .post('/api/architectures')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-2')
    .send(sampleGraph);
  const id = created.body.architecture._id;

  assert.equal(
    (await request(app).get(`/api/architectures/${id}`).set('x-internal-key', INTERNAL_KEY).set('x-user-id', 'other')).status,
    404
  );

  const badCreate = await request(app)
    .post('/api/architectures')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'owner-2')
    .send({ name: '', nodes: [], edges: [] });
  assert.equal(badCreate.status, 400);
});
