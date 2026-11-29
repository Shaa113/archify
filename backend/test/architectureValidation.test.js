import test from 'node:test';
import assert from 'node:assert/strict';
import { architectureSchema } from '../src/modules/architecture/architectureValidation.js';

const validArchitecture = {
  name: 'Round trip',
  nodes: [
    { id: 'n1', position: { x: 0, y: 1 }, data: {} },
    { id: 'n2', position: { x: 2, y: 3 }, data: {} }
  ],
  edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
};

test('accepts a valid architecture graph', () => {
  assert.equal(architectureSchema.safeParse(validArchitecture).success, true);
});

test('rejects connections to missing components', () => {
  const invalidArchitecture = {
    ...validArchitecture,
    edges: [{ id: 'e1', source: 'n1', target: 'missing' }]
  };

  assert.equal(architectureSchema.safeParse(invalidArchitecture).success, false);
});