import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateArchitecture } from '../src/services/simulationService.js';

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
  assert.equal(first.results.queueDepthEstimate, null);
});

test('rejects architectures without required compute and database components', () => {
  const result = simulateArchitecture({
    name: 'Incomplete',
    nodes: [{ id: 'cache', position: { x: 0, y: 0 }, data: { type: 'redis' } }],
    edges: []
  }, inputs);

  assert.deepEqual(result, {
    success: false,
    message: 'A supported simulation needs at least one application server and one SQL database.'
  });
});

test('models NoSQL stores and reports backlog separately from rejected requests', () => {
  const queuedArchitecture = {
    ...architecture,
    nodes: [
      architecture.nodes[0],
      { id: 'queue', position: { x: 1, y: 1 }, data: { type: 'queue' } },
      { id: 'db', position: { x: 2, y: 0 }, data: { type: 'nosql' } }
    ],
    edges: [
      { id: 'app-queue', source: 'app', target: 'queue' },
      { id: 'queue-db', source: 'queue', target: 'db' }
    ]
  };
  const result = simulateArchitecture(queuedArchitecture, {
    ...inputs,
    incomingRps: 100,
    durationSeconds: 60,
    serverCapacityRps: 100,
    serverInstances: 1,
    databaseCapacityQps: 30,
    cacheHitRatePercent: 0
  });

  assert.equal(result.success, true);
  if (!result.success) return;
  assert.equal(result.results.throughputRps, 30);
  assert.equal(result.results.rejectedRequestsRps, 0);
  assert.equal(result.results.queueDepthEstimate, 4200);
});

test('rejects simulations when no application server can reach a database', () => {
  const disconnected = {
    ...architecture,
    edges: [{ id: 'app-cache', source: 'app', target: 'cache' }]
  };

  assert.deepEqual(simulateArchitecture(disconnected, inputs), {
    success: false,
    message: 'Connect at least one application server to a SQL or NoSQL database before simulating.'
  });
});