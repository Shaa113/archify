import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/modules/identity/User.js';
import { Blueprint } from '../src/modules/ai/Blueprint.js';
import { generateArchitecture } from '../src/modules/ai/requirementService.js';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/archify_test';

async function registerAgent(email) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'AI Tester', email, password: 'Password123!' });
  assert.equal(res.status, 201);
  return { agent, userId: res.body.user.id };
}

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Blueprint.deleteMany({})]);
});

after(async () => {
  await Promise.all([User.deleteMany({}), Blueprint.deleteMany({})]);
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
  const { agent, userId } = await registerAgent('ai-owner@example.com');
  const { agent: other } = await registerAgent('ai-other@example.com');

  const bp1 = await Blueprint.create({ userId, projectName: 'Alpha', description: 'First', version: 1, architecture: { ok: 1 } });
  const bp2 = await Blueprint.create({ userId, projectName: 'Alpha', description: 'Second', version: 2, architecture: { ok: 2 } });

  const list = await agent.get('/api/ai/blueprints');
  assert.equal(list.status, 200);
  assert.equal(list.body.blueprints.length, 2);
  assert.equal(list.body.blueprints[0]._id, bp2._id.toString());

  const one = await agent.get(`/api/ai/blueprints/${bp1._id}`);
  assert.equal(one.status, 200);
  assert.equal(one.body.blueprint.version, 1);

  const forbidden = await other.get(`/api/ai/blueprints/${bp1._id}`);
  assert.equal(forbidden.status, 404);
});
