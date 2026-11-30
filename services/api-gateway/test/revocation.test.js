import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
const JWT_SECRET = 'revocation_test_jwt_secret_123456';
process.env.JWT_SECRET = JWT_SECRET;
process.env.INTERNAL_API_KEY = 'revocation_test_internal_key_123456';

const { isTokenRevoked, revokeToken, revokeAllBeforeNow } = await import('../src/services/revocationService.js');
const { createAuthGate } = await import('../src/middleware/authGate.js');

function makeFakeRedis({ ready = true, fail = false } = {}) {
  const store = new Map();
  return {
    store,
    get isReady() {
      return ready;
    },
    async mGet(keys) {
      if (fail) throw new Error('Simulated Redis read failure');
      return keys.map((k) => store.get(k)?.value ?? null);
    },
    async set(key, value, opts) {
      if (fail) throw new Error('Simulated Redis write failure');
      store.set(key, { value, ttl: opts?.EX });
    }
  };
}

test('rejects tokens missing jti and revokes jti on logout across protected routes and /api/auth/session', async () => {
  const fakeRedis = makeFakeRedis();
  const missingJti = await isTokenRevoked({ userId: 'u1', iat: 1000 }, fakeRedis);
  assert.equal(missingJti.revoked, true);
  assert.equal(missingJti.reason, 'missing_jti');

  const token = jwt.sign({ userId: 'u1', jti: 'jti-abc-123' }, JWT_SECRET, { expiresIn: '1h' });
  await revokeToken(token, fakeRedis);
  assert.ok(fakeRedis.store.has('revoked:jti-abc-123'));
  assert.ok(fakeRedis.store.get('revoked:jti-abc-123').ttl > 3500);

  const authGate = createAuthGate({
    revocationChecker: (decoded) => isTokenRevoked(decoded, fakeRedis)
  });

  const app = express();
  app.use(cookieParser());
  app.use('/api', authGate);
  app.get('/api/auth/session', (_req, res) => res.json({ status: 'success', authenticated: true }));
  app.get('/api/architectures', (_req, res) => res.json({ status: 'success' }));

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const protectedRes = await fetch(`${baseUrl}/api/architectures`, {
      headers: { Cookie: `archify_session=${token}` }
    });
    assert.equal(protectedRes.status, 401);

    const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: `archify_session=${token}` }
    });
    assert.equal(sessionRes.status, 200);
    const sessionBody = await sessionRes.json();
    assert.equal(sessionBody.authenticated, false);
    assert.match(sessionRes.headers.get('set-cookie') || '', /archify_session=;/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('invalidBefore:{userId} rejects older iat tokens and accepts newer tokens', async () => {
  const fakeRedis = makeFakeRedis();
  const nowSec = Math.floor(Date.now() / 1000);
  const oldToken = jwt.sign({ userId: 'u2', jti: 'jti-old', iat: nowSec - 60 }, JWT_SECRET, { expiresIn: '1h' });
  const newToken = jwt.sign({ userId: 'u2', jti: 'jti-new', iat: nowSec + 5 }, JWT_SECRET, { expiresIn: '1h' });

  await revokeAllBeforeNow('u2', null, fakeRedis);
  assert.ok(fakeRedis.store.has('invalidBefore:u2'));
  assert.equal(fakeRedis.store.get('invalidBefore:u2').ttl, 7 * 24 * 60 * 60);

  const oldCheck = await isTokenRevoked(jwt.verify(oldToken, JWT_SECRET), fakeRedis);
  assert.equal(oldCheck.revoked, true);
  assert.equal(oldCheck.reason, 'invalid_before');

  const newCheck = await isTokenRevoked(jwt.verify(newToken, JWT_SECRET), fakeRedis);
  assert.equal(newCheck.revoked, false);
});

test('fails open when Redis is disconnected or throws during revocation check', async () => {
  const downRedis = makeFakeRedis({ ready: false });
  const res1 = await isTokenRevoked({ userId: 'u3', jti: 'jti-3', iat: 1000 }, downRedis);
  assert.equal(res1.revoked, false);
  assert.equal(res1.failOpen, true);

  const errorRedis = makeFakeRedis({ ready: true, fail: true });
  const res2 = await isTokenRevoked({ userId: 'u3', jti: 'jti-3', iat: 1000 }, errorRedis);
  assert.equal(res2.revoked, false);
  assert.equal(res2.failOpen, true);
});
