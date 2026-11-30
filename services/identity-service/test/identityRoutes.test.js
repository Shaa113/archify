import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'mongodb://127.0.0.1:27017/identity_test';
const INTERNAL_KEY = 'test_internal_key_123456';

let archDown = false;
let deletedUserCalls = [];
let mockArchServer;

await new Promise((resolve) => {
  mockArchServer = http.createServer((req, res) => {
    if (archDown) {
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'error', message: 'Unavailable' }));
      return;
    }
    if (req.headers['x-internal-key'] !== INTERNAL_KEY) {
      res.writeHead(403, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'error' }));
      return;
    }
    deletedUserCalls.push(req.url);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'success' }));
  });
  mockArchServer.listen(0, '127.0.0.1', resolve);
});

const { port } = mockArchServer.address();
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DB_URL;
process.env.JWT_SECRET = 'test_jwt_secret_123456';
process.env.INTERNAL_API_KEY = INTERNAL_KEY;
process.env.ARCHITECTURE_SERVICE_URL = `http://127.0.0.1:${port}`;

const { app } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');

before(async () => {
  await mongoose.connect(TEST_DB_URL, { serverSelectionTimeoutMS: 5000 });
});

beforeEach(async () => {
  archDown = false;
  deletedUserCalls = [];
  await User.deleteMany({});
});

after(async () => {
  await User.deleteMany({});
  await mongoose.disconnect();
  mockArchServer.close();
});

test('registers, checks session, updates preferences, and keeps user intact if downstream delete fails', async () => {
  const reg = await request(app)
    .post('/api/auth/register')
    .set('x-internal-key', INTERNAL_KEY)
    .send({ name: 'ID Tester', email: 'id@example.com', password: 'Password123!' });
  assert.equal(reg.status, 201);
  const userId = reg.body.user.id;
  const cookie = reg.headers['set-cookie'];
  assert.ok(cookie);

  const session = await request(app)
    .get('/api/auth/session')
    .set('x-internal-key', INTERNAL_KEY)
    .set('Cookie', cookie);
  assert.equal(session.status, 200);
  assert.equal(session.body.authenticated, true);

  const prefs = await request(app)
    .patch('/api/auth/preferences')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', userId)
    .send({ theme: 'dark' });
  assert.equal(prefs.status, 200);
  assert.equal(prefs.body.preferences.theme, 'dark');

  // Simulate architecture-service down during deleteAccount
  archDown = true;
  const failedDel = await request(app)
    .delete('/api/auth/account')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', userId)
    .send({ password: 'Password123!' });
  assert.equal(failedDel.status, 502);
  assert.equal(await User.countDocuments({ _id: userId }), 1);

  // Retry succeeds when architecture-service is back up
  archDown = false;
  const okDel = await request(app)
    .delete('/api/auth/account')
    .set('x-internal-key', INTERNAL_KEY)
    .set('x-user-id', userId)
    .send({ password: 'Password123!' });
  assert.equal(okDel.status, 200);
  assert.equal(await User.countDocuments({ _id: userId }), 0);
  assert.equal(deletedUserCalls.length, 1);
});

test('supports login, invalid password rejection, logout, and unauthenticated session', async () => {
  const reg = await request(app)
    .post('/api/auth/register')
    .set('x-internal-key', INTERNAL_KEY)
    .send({ name: 'Login Tester', email: 'login@example.com', password: 'Password123!' });
  assert.equal(reg.status, 201);

  const badLogin = await request(app)
    .post('/api/auth/login')
    .set('x-internal-key', INTERNAL_KEY)
    .send({ email: 'login@example.com', password: 'WrongPassword!' });
  assert.equal(badLogin.status, 401);

  const goodLogin = await request(app)
    .post('/api/auth/login')
    .set('x-internal-key', INTERNAL_KEY)
    .send({ email: 'login@example.com', password: 'Password123!' });
  assert.equal(goodLogin.status, 200);
  const loginCookie = goodLogin.headers['set-cookie'];
  assert.ok(loginCookie);

  const logoutRes = await request(app)
    .post('/api/auth/logout')
    .set('x-internal-key', INTERNAL_KEY)
    .set('Cookie', loginCookie);
  assert.equal(logoutRes.status, 200);
  assert.match(String(logoutRes.headers['set-cookie']?.[0] || ''), /archify_session=;/);

  const unauthSession = await request(app)
    .get('/api/auth/session')
    .set('x-internal-key', INTERNAL_KEY);
  assert.equal(unauthSession.status, 200);
  assert.equal(unauthSession.body.authenticated, false);
  assert.equal(unauthSession.body.user, undefined);
});
