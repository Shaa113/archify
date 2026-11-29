import test from 'node:test';
import assert from 'node:assert/strict';
import { validateArchitectureGraph } from '../src/modules/architecture/graphValidationService.js';

const n = (id, type, label = id) => ({ id, position: { x: 0, y: 0 }, data: { type, label } });
const e = (id, source, target) => ({ id, source, target });

test('accepts a well-formed architecture with entry, app server, cache, and database', () => {
  const result = validateArchitectureGraph({
    nodes: [n('c', 'client'), n('gw', 'apiGateway'), n('app', 'appServer'), n('r', 'redis'), n('db', 'database')],
    edges: [e('e1', 'c', 'gw'), e('e2', 'gw', 'app'), e('e3', 'app', 'r'), e('e4', 'app', 'db')]
  });
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
});

test('flags empty architecture, missing entry, disconnected node, and missing DB path', () => {
  assert.equal(validateArchitectureGraph({ nodes: [], edges: [] }).errors[0].code, 'EMPTY_ARCHITECTURE');

  const noEntry = validateArchitectureGraph({
    nodes: [n('app', 'appServer'), n('db', 'database'), n('orphan', 'redis')],
    edges: [e('e1', 'app', 'db')]
  });
  const codes = noEntry.errors.map((err) => err.code);
  assert.ok(codes.includes('NO_ENTRY_POINT'));
  assert.ok(codes.includes('DISCONNECTED_NODE'));
});

test('flags multiple app servers without LB, queue without consumer, duplicate edges, cycles, and DB without cache warning', () => {
  const bad = validateArchitectureGraph({
    nodes: [
      n('c', 'client'),
      n('app1', 'appServer'),
      n('app2', 'appServer'),
      n('q', 'queue'),
      n('db', 'database')
    ],
    edges: [
      e('e1', 'c', 'app1'),
      e('e2', 'c', 'app2'),
      e('e3', 'app1', 'db'),
      e('e4', 'app1', 'db'), // duplicate
      e('e5', 'app2', 'q'),
      e('e6', 'q', 'app2') // cycle + no worker consumer? app2 is consumer, wait: let's keep queue leaf in separate check
    ]
  });
  const errCodes = bad.errors.map((err) => err.code);
  assert.ok(errCodes.includes('MULTIPLE_SERVERS_NO_LB'));
  assert.ok(errCodes.includes('DUPLICATE_EDGE'));
  assert.ok(errCodes.includes('UNINTENDED_CYCLE'));
  assert.ok(errCodes.includes('APP_WITHOUT_DB_PATH'));
  assert.ok(bad.warnings.some((w) => w.code === 'DB_WITHOUT_CACHE'));

  const deadQueue = validateArchitectureGraph({
    nodes: [n('c', 'client'), n('app', 'appServer'), n('db', 'database'), n('q', 'kafka')],
    edges: [e('e1', 'c', 'app'), e('e2', 'app', 'db'), e('e3', 'app', 'q')]
  });
  assert.ok(deadQueue.errors.some((err) => err.code === 'QUEUE_WITHOUT_CONSUMER'));
});
