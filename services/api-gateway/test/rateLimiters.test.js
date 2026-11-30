import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'rate_limit_test_jwt_secret_123456';
process.env.INTERNAL_API_KEY = 'rate_limit_test_internal_key_123456';

const { createRateLimiters } = await import('../src/middleware/rateLimiters.js');

function makeFakeStore(prefix, { shouldFail = () => false } = {}) {
  const counts = new Map();
  return {
    prefix,
    async increment(key) {
      if (shouldFail()) {
        throw new Error('Simulated Redis outage');
      }
      const fullKey = `${prefix}${key}`;
      const next = (counts.get(fullKey) || 0) + 1;
      counts.set(fullKey, next);
      return {
        totalHits: next,
        resetTime: new Date(Date.now() + 15 * 60 * 1000)
      };
    },
    async decrement(key) {
      const fullKey = `${prefix}${key}`;
      const cur = counts.get(fullKey) || 0;
      if (cur > 0) counts.set(fullKey, cur - 1);
    },
    async resetKey(key) {
      counts.delete(`${prefix}${key}`);
    }
  };
}

test('enforces auth rate limit (10) using injectable store and returns 429 on 11th request', async () => {
  const stores = {};
  const { authRateLimiter } = createRateLimiters({
    skip: () => false,
    storeFactory: (prefix) => {
      stores[prefix] = makeFakeStore(prefix);
      return stores[prefix];
    }
  });

  const app = express();
  app.post('/api/auth/login', authRateLimiter, (_req, res) => res.json({ ok: true }));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    for (let i = 1; i <= 10; i++) {
      const r = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST' });
      assert.equal(r.status, 200);
    }
    const blocked = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST' });
    assert.equal(blocked.status, 429);
    const body = await blocked.json();
    assert.equal(body.code, 'AUTH_RATE_LIMITED');
    assert.ok(stores['rl:auth:']);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('fails open when Redis store throws an error', async () => {
  const { authRateLimiter } = createRateLimiters({
    skip: () => false,
    storeFactory: (prefix) => makeFakeStore(prefix, { shouldFail: () => true })
  });

  const app = express();
  app.post('/api/auth/login', authRateLimiter, (_req, res) => res.status(200).json({ ok: true }));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const res = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST' });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
