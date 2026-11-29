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
const { Blueprint } = await import('../src/modules/ai/Blueprint.js');
const { generateArchitecture } = await import('../src/modules/ai/requirementService.js');

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Blueprint.deleteMany({});
});

after(async () => {
  await Blueprint.deleteMany({});
  await mongoose.disconnect();
});

test('generateArchitecture versions blueprints with a mocked LLM', async () => {
  const mockLLM = async () => ({ projectOverview: { name: 'Taskify', summary: 'Mocked' } });
  const v1 = await generateArchitecture('user-1', { projectName: 'Taskify', description: 'Task app' }, mockLLM);
  const v2 = await generateArchitecture('user-1', { projectName: 'Taskify', description: 'Task app v2' }, mockLLM);
  assert.equal(v1.version, 1);
  assert.equal(v2.version, 2);
});

test('generateArchitecture propagates mocked timeout and parse errors', async () => {
  await assert.rejects(
    () => generateArchitecture('user-1', { projectName: 'T', description: 'D' }, async () => {
      const err = new Error('AI request timed out');
      err.code = 'AI_TIMEOUT';
      throw err;
    }),
    { code: 'AI_TIMEOUT' }
  );

  await assert.rejects(
    () => generateArchitecture('user-1', { projectName: 'T', description: 'D' }, async () => {
      const err = new Error('Unparsable output');
      err.code = 'AI_PARSING_ERROR';
      throw err;
    }),
    { code: 'AI_PARSING_ERROR' }
  );
});

test('GET /api/ai/blueprints and /api/ai/blueprints/:id list newest first and enforce ownership', async () => {
  const bp1 = await Blueprint.create({ userId: 'user-a', projectName: 'Alpha', description: 'First', version: 1, architecture: { ok: 1 } });
  const bp2 = await Blueprint.create({ userId: 'user-a', projectName: 'Alpha', description: 'Second', version: 2, architecture: { ok: 2 } });

  const list = await request(app)
    .get('/api/ai/blueprints')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'user-a');
  assert.equal(list.status, 200);
  assert.equal(list.body.blueprints.length, 2);
  assert.equal(list.body.blueprints[0]._id, bp2._id.toString());

  const one = await request(app)
    .get(`/api/ai/blueprints/${bp1._id}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'user-a');
  assert.equal(one.status, 200);
  assert.equal(one.body.blueprint.version, 1);

  const forbidden = await request(app)
    .get(`/api/ai/blueprints/${bp1._id}`)
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', 'user-b');
  assert.equal(forbidden.status, 404);
});
