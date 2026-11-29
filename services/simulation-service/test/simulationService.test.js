import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateArchitecture } from '../src/services/simulationEngine.js';

const architecture = {
  name: 'Capacity test',
  nodes: [
    { id: 'app', position: { x: 0, y: 0 }, data: { type: 'appServer' } },
    { id: 'cache', position: { x: 1, y: 0 }, data: { type: 'redis' } },
    { id: 'db', position: { x: 2, y: 0 }, data: { type: 'database' } }
  ],
  edges: [
    { id: 'app-cache', source: 'app', target: 'cache' },
    { id: 'cache-db', source: 'cache', target: 'db' }
  ]
};

const inputs = {
  incomingRps: 1000,
  durationSeconds: 60,
  serverCapacityRps: 500,
  serverInstances: 2,
  databaseCapacityQps: 300,
  cacheHitRatePercent: 50,
  queriesPerRequest: 1
};

test('computes deterministic capacity limits from server and database assumptions', () => {
  const first = simulateArchitecture(architecture, inputs);
  const second = simulateArchitecture(architecture, inputs);
  assert.equal(first.success, true);
  assert.deepEqual(first, second);
  if (!first.success) return;
  assert.equal(first.results.throughputRps, 600);
  assert.equal(first.results.rejectedRequestsRps, 400);
  assert.equal(first.results.bottleneck, 'Database');
});

test('rejects architectures without required compute and database components', () => {
  const result = simulateArchitecture({
    name: 'Incomplete',
    nodes: [{ id: 'cache', position: { x: 0, y: 0 }, data: { type: 'redis' } }],
    edges: []
  }, inputs);
  assert.deepEqual(result, {
    success: false,
    message: 'A supported simulation needs at least one application server and one database (SQL or NoSQL).'
  });
});

test('latency reflects appServer bottleneck utilization and warns on multiple servers without load balancer', () => {
  const result = simulateArchitecture({
    name: 'No LB',
    nodes: [
      { id: 'app1', position: { x: 0, y: 0 }, data: { type: 'appServer' } },
      { id: 'app2', position: { x: 0, y: 100 }, data: { type: 'appServer' } },
      { id: 'db', position: { x: 200, y: 0 }, data: { type: 'database' } }
    ],
    edges: [{ id: 'e1', source: 'app1', target: 'db' }, { id: 'e2', source: 'app2', target: 'db' }]
  }, {
    incomingRps: 5000,
    durationSeconds: 60,
    serverCapacityRps: 500,
    serverInstances: 1,
    databaseCapacityQps: 100000,
    cacheHitRatePercent: 0,
    queriesPerRequest: 1
  });
  assert.equal(result.success, true);
  if (!result.success) return;
  assert.equal(result.results.estimatedP95LatencyMs, 2580);
  assert.equal(result.results.warnings.length, 1);
});
