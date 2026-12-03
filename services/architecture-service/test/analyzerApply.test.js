import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { analyzeArchitecture } from '../src/modules/architecture/analyzerService.js';
import { createApplyHandler, createPreviewHandler } from '../src/modules/architecture/analysisController.js';

function makeHarness({ architecture, run, userId = 'user-1' }) {
  let savedArch = false;
  let savedRun = false;
  let cacheInvalidated = false;

  const archDoc = architecture
    ? {
        ...architecture,
        save: async () => {
          savedArch = true;
          archDoc.updatedAt = new Date(Date.now() + 1000);
          return archDoc;
        }
      }
    : null;

  const runDoc = run
    ? {
        ...run,
        save: async () => {
          savedRun = true;
          return runDoc;
        }
      }
    : null;

  const ArchitectureModel = {
    findOne: async (query) => {
      if (!archDoc) return null;
      if (query._id === archDoc._id && query.userId === archDoc.userId) return archDoc;
      return null;
    }
  };

  const AnalysisRunModel = {
    findOne: async (query) => {
      if (!runDoc) return null;
      if (query._id === runDoc._id && query.userId === runDoc.userId) return runDoc;
      return null;
    }
  };

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { userId };
    next();
  });
  app.post(
    '/api/analysis/:analysisId/findings/:findingId/preview',
    createPreviewHandler({ AnalysisRunModel, ArchitectureModel, isValidId: () => true })
  );
  app.post(
    '/api/analysis/:analysisId/findings/:findingId/apply',
    createApplyHandler({
      AnalysisRunModel,
      ArchitectureModel,
      invalidateCache: async () => {
        cacheInvalidated = true;
      },
      isValidId: () => true
    })
  );

  return {
    app,
    wasArchSaved: () => savedArch,
    wasRunSaved: () => savedRun,
    wasCacheInvalidated: () => cacheInvalidated,
    archDoc,
    runDoc
  };
}

async function post(app, path) {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST' });
    return { status: res.status, body: await res.json() };
  } finally {
    server.close();
  }
}

test('preview returns diff without modifying architecture or run', async () => {
  const updatedAt = new Date('2026-12-03T10:00:00Z');
  const architecture = {
    _id: 'arch-1',
    userId: 'user-1',
    name: 'No LB App',
    updatedAt,
    nodes: [
      { id: 'c1', position: { x: 0, y: 100 }, data: { label: 'Client', type: 'client' } },
      { id: 'a1', position: { x: 200, y: 60 }, data: { label: 'App 1', type: 'appServer' } },
      { id: 'a2', position: { x: 200, y: 180 }, data: { label: 'App 2', type: 'appServer' } },
      { id: 'db1', position: { x: 420, y: 120 }, data: { label: 'DB', type: 'database' } }
    ],
    edges: [
      { id: 'e1', source: 'c1', target: 'a1' },
      { id: 'e2', source: 'a1', target: 'db1' },
      { id: 'e3', source: 'a2', target: 'db1' }
    ]
  };
  const analysis = analyzeArchitecture(architecture, null);
  const lbFinding = analysis.findings.find((f) => f.ruleId === 'MULTIPLE_SERVERS_NO_LB');
  assert.ok(lbFinding?.suggestedChange);

  const run = { _id: 'run-1', userId: 'user-1', architectureId: 'arch-1', architectureUpdatedAt: updatedAt, findings: analysis.findings };
  const h = makeHarness({ architecture, run });

  const res = await post(h.app, `/api/analysis/run-1/findings/${lbFinding.id}/preview`);
  assert.equal(res.status, 200);
  assert.equal(res.body.diff.addedNodes.length, 1);
  assert.equal(res.body.diff.addedNodes[0].data.type, 'loadBalancer');
  assert.equal(h.wasArchSaved(), false);
  assert.equal(h.wasRunSaved(), false);
});

test('apply works for MULTIPLE_SERVERS_NO_LB, DB_WITHOUT_CACHE, DISCONNECTED_NODE, and DUPLICATE_EDGE', async () => {
  const updatedAt = new Date('2026-12-03T10:00:00Z');
  const architecture = {
    _id: 'arch-2',
    userId: 'user-1',
    name: 'Multi-Issue App',
    updatedAt,
    nodes: [
      { id: 'c1', position: { x: 0, y: 100 }, data: { label: 'Client', type: 'client' } },
      { id: 'a1', position: { x: 200, y: 60 }, data: { label: 'App 1', type: 'appServer' } },
      { id: 'a2', position: { x: 200, y: 180 }, data: { label: 'App 2', type: 'appServer' } },
      { id: 'db1', position: { x: 420, y: 120 }, data: { label: 'DB', type: 'database' } },
      { id: 'm1', position: { x: 420, y: 260 }, data: { label: 'Metrics', type: 'monitoring' } }
    ],
    edges: [
      { id: 'e1', source: 'c1', target: 'a1' },
      { id: 'e2', source: 'a1', target: 'db1' },
      { id: 'e2-dup', source: 'a1', target: 'db1' },
      { id: 'e3', source: 'a2', target: 'db1' }
    ]
  };
  const analysis = analyzeArchitecture(architecture, null);

  for (const rule of ['MULTIPLE_SERVERS_NO_LB', 'DB_WITHOUT_CACHE', 'DISCONNECTED_NODE', 'DUPLICATE_EDGE']) {
    const finding = analysis.findings.find((f) => f.ruleId === rule);
    assert.ok(finding?.suggestedChange, `Expected suggestedChange for ${rule}`);
    const run = {
      _id: 'run-2',
      userId: 'user-1',
      architectureId: 'arch-2',
      architectureUpdatedAt: updatedAt,
      findings: analysis.findings,
      appliedFindingIds: []
    };
    const h = makeHarness({ architecture: structuredClone(architecture), run });
    const res = await post(h.app, `/api/analysis/run-2/findings/${finding.id}/apply`);
    assert.equal(res.status, 200, `Expected 200 for ${rule}, got ${JSON.stringify(res.body)}`);
    assert.equal(h.wasArchSaved(), true);
    assert.equal(h.wasCacheInvalidated(), true);
    assert.ok(h.runDoc.appliedFindingIds.includes(finding.id));
  }
});

test('returns 409 when architecture changed since analysis', async () => {
  const architecture = {
    _id: 'arch-3',
    userId: 'user-1',
    name: 'Stale App',
    updatedAt: new Date('2026-12-03T11:00:00Z'),
    nodes: [
      { id: 'c1', position: { x: 0, y: 100 }, data: { label: 'Client', type: 'client' } },
      { id: 'a1', position: { x: 200, y: 100 }, data: { label: 'App', type: 'appServer' } },
      { id: 'db1', position: { x: 400, y: 100 }, data: { label: 'DB', type: 'database' } }
    ],
    edges: [
      { id: 'e1', source: 'c1', target: 'a1' },
      { id: 'e2', source: 'a1', target: 'db1' }
    ]
  };
  const analysis = analyzeArchitecture(architecture, null);
  const cacheFinding = analysis.findings.find((f) => f.ruleId === 'DB_WITHOUT_CACHE');
  const run = {
    _id: 'run-3',
    userId: 'user-1',
    architectureId: 'arch-3',
    architectureUpdatedAt: new Date('2026-12-03T10:00:00Z'),
    findings: analysis.findings
  };
  const h = makeHarness({ architecture, run });
  const res = await post(h.app, `/api/analysis/run-3/findings/${cacheFinding.id}/apply`);
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'STALE_ANALYSIS');
});

test('returns 404 for another user analysis, 422 for non-fixable finding, and 400 for invalid operations', async () => {
  const updatedAt = new Date('2026-12-03T10:00:00Z');
  const architecture = {
    _id: 'arch-4',
    userId: 'user-1',
    name: 'Valid App',
    updatedAt,
    nodes: [
      { id: 'c1', position: { x: 0, y: 100 }, data: { label: 'Client', type: 'client' } },
      { id: 'a1', position: { x: 200, y: 100 }, data: { label: 'App', type: 'appServer' } },
      { id: 'r1', position: { x: 400, y: 40 }, data: { label: 'Redis', type: 'redis' } },
      { id: 'db1', position: { x: 400, y: 160 }, data: { label: 'DB', type: 'database' } }
    ],
    edges: [
      { id: 'e1', source: 'c1', target: 'a1' },
      { id: 'e2', source: 'a1', target: 'r1' },
      { id: 'e3', source: 'a1', target: 'db1' }
    ]
  };
  const analysis = analyzeArchitecture(architecture, null);
  const noSimFinding = analysis.findings.find((f) => f.ruleId === 'NO_SIMULATION_YET');
  assert.equal(noSimFinding.action?.target, 'simulations');

  const run = {
    _id: 'run-4',
    userId: 'user-1',
    architectureId: 'arch-4',
    architectureUpdatedAt: updatedAt,
    findings: [
      ...analysis.findings,
      {
        id: 'BAD_OPS',
        ruleId: 'BAD_OPS',
        suggestedChange: {
          summary: 'Invalid node type',
          operations: [{ op: 'add_node', tempId: 'x', nodeType: 'hackedType', label: 'Bad', position: { x: 0, y: 0 } }]
        }
      }
    ]
  };

  // 404 for other user
  const hOther = makeHarness({ architecture, run, userId: 'user-2' });
  const r404 = await post(hOther.app, `/api/analysis/run-4/findings/${noSimFinding.id}/apply`);
  assert.equal(r404.status, 404);

  // 422 for non-fixable finding
  const hOwner = makeHarness({ architecture, run, userId: 'user-1' });
  const r422 = await post(hOwner.app, `/api/analysis/run-4/findings/${noSimFinding.id}/apply`);
  assert.equal(r422.status, 422);

  // 400 for invalid operations
  const r400 = await post(hOwner.app, '/api/analysis/run-4/findings/BAD_OPS/apply');
  assert.equal(r400.status, 400);
});
