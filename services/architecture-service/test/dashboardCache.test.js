import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'mongodb://127.0.0.1:27017/architecture_test';
process.env.INTERNAL_API_KEY = 'cache_test_internal_key_123456';

const {
  dashboardCacheKey,
  getCachedDashboard,
  setCachedDashboard,
  invalidateDashboardCache
} = await import('../src/modules/dashboard/dashboardCache.js');
const { createDashboardHandler } = await import('../src/modules/dashboard/dashboardController.js');

function makeFakeRedis({ ready = true, fail = false } = {}) {
  const store = new Map();
  return {
    store,
    get isReady() {
      return ready;
    },
    async get(key) {
      if (fail) throw new Error('Simulated Redis GET failure');
      return store.get(key)?.value ?? null;
    },
    async set(key, value, opts) {
      if (fail) throw new Error('Simulated Redis SET failure');
      store.set(key, { value, ttl: opts?.EX });
    },
    async del(key) {
      if (fail) throw new Error('Simulated Redis DEL failure');
      store.delete(key);
    }
  };
}

function makeServer(handler) {
  const app = express();
  app.use((req, _res, next) => {
    req.user = { userId: 'user-cache-1' };
    req.id = 'req-cache-test';
    next();
  });
  app.get('/api/dashboard/summary', handler);
  return new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
}

test('dashboard cache serves MISS then HIT, and invalidation resets to MISS', async () => {
  const fakeRedis = makeFakeRedis();
  let computeCalls = 0;

  const handler = createDashboardHandler({
    cache: {
      get: (u) => getCachedDashboard(u, fakeRedis),
      set: (u, p) => setCachedDashboard(u, p, fakeRedis)
    },
    fetchArchSummary: async () => {
      computeCalls++;
      return { architectureCount: 2, analysisCount: 1, recentArchitectures: [], recentAnalyses: [] };
    },
    fetchSimSummary: async () => ({ simulationCount: 1, recentSimulations: [], degraded: false }),
    fetchBlueprintCount: async () => 3
  });

  const server = await makeServer(handler);
  const url = `http://127.0.0.1:${server.address().port}/api/dashboard/summary`;
  try {
    const r1 = await fetch(url);
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get('x-cache'), 'MISS');
    assert.equal(computeCalls, 1);

    const r2 = await fetch(url);
    assert.equal(r2.status, 200);
    assert.equal(r2.headers.get('x-cache'), 'HIT');
    assert.equal(computeCalls, 1);

    const entry = fakeRedis.store.get(dashboardCacheKey('user-cache-1'));
    assert.equal(entry.ttl, 30);

    await invalidateDashboardCache('user-cache-1', fakeRedis);
    const r3 = await fetch(url);
    assert.equal(r3.status, 200);
    assert.equal(r3.headers.get('x-cache'), 'MISS');
    assert.equal(computeCalls, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('dashboard cache does not cache degraded responses and falls back when Redis errors', async () => {
  const fakeRedis = makeFakeRedis();
  let computeCalls = 0;

  const degradedHandler = createDashboardHandler({
    cache: {
      get: (u) => getCachedDashboard(u, fakeRedis),
      set: (u, p) => setCachedDashboard(u, p, fakeRedis)
    },
    fetchArchSummary: async () => {
      computeCalls++;
      return { architectureCount: 1, analysisCount: 0, recentArchitectures: [], recentAnalyses: [] };
    },
    fetchSimSummary: async () => ({ simulationCount: 0, recentSimulations: [], degraded: true }),
    fetchBlueprintCount: async () => 0
  });

  const s1 = await makeServer(degradedHandler);
  try {
    const url = `http://127.0.0.1:${s1.address().port}/api/dashboard/summary`;
    const r1 = await fetch(url);
    assert.equal(r1.headers.get('x-cache'), 'MISS');
    const b1 = await r1.json();
    assert.equal(b1.summary.degraded, true);
    assert.equal(fakeRedis.store.size, 0);

    const r2 = await fetch(url);
    assert.equal(r2.headers.get('x-cache'), 'MISS');
    assert.equal(computeCalls, 2);
  } finally {
    await new Promise((resolve) => s1.close(resolve));
  }

  const failingRedis = makeFakeRedis({ ready: true, fail: true });
  const fallbackHandler = createDashboardHandler({
    cache: {
      get: (u) => getCachedDashboard(u, failingRedis),
      set: (u, p) => setCachedDashboard(u, p, failingRedis)
    },
    fetchArchSummary: async () => ({ architectureCount: 4, analysisCount: 0, recentArchitectures: [], recentAnalyses: [] }),
    fetchSimSummary: async () => ({ simulationCount: 0, recentSimulations: [], degraded: false }),
    fetchBlueprintCount: async () => 0
  });
  const s2 = await makeServer(fallbackHandler);
  try {
    const res = await fetch(`http://127.0.0.1:${s2.address().port}/api/dashboard/summary`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-cache'), 'MISS');
    const body = await res.json();
    assert.equal(body.summary.architectureCount, 4);
  } finally {
    await new Promise((resolve) => s2.close(resolve));
  }
});
