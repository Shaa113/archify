import crypto from 'node:crypto';
import { z } from 'zod';
import { validateArchitectureGraph } from './graphValidationService.js';

const ALLOWED_NODE_TYPES = [
  'client',
  'dns',
  'cdn',
  'apiGateway',
  'loadBalancer',
  'appServer',
  'worker',
  'database',
  'nosql',
  'redis',
  'queue',
  'kafka',
  'objectStorage',
  'monitoring'
];

const addNodeOpSchema = z.object({
  op: z.literal('add_node'),
  tempId: z.string().min(1).max(60),
  nodeType: z.enum(ALLOWED_NODE_TYPES),
  label: z.string().trim().min(1).max(80),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite()
  })
});

const addEdgeOpSchema = z.object({
  op: z.literal('add_edge'),
  source: z.string().min(1).max(100),
  target: z.string().min(1).max(100)
});

const removeEdgeOpSchema = z.object({
  op: z.literal('remove_edge'),
  edgeId: z.string().min(1).max(100)
});

const updateNodeOpSchema = z.object({
  op: z.literal('update_node'),
  nodeId: z.string().min(1).max(100),
  label: z.string().trim().min(1).max(80).optional()
});

export const suggestedChangeSchema = z.object({
  summary: z.string().trim().min(1).max(240),
  operations: z.array(
    z.discriminatedUnion('op', [
      addNodeOpSchema,
      addEdgeOpSchema,
      removeEdgeOpSchema,
      updateNodeOpSchema
    ])
  ).min(1).max(20)
});

const RULE_DETAILS = {
  EMPTY_ARCHITECTURE: {
    category: 'Structural',
    title: 'Architecture canvas is empty',
    whyItMatters: 'An empty graph cannot be simulated or deployed.',
    recommendation: 'Add at least an entry point (Client/Gateway), Application Server, and Database.',
    impact: 'Blocks all downstream validation and capacity simulation.',
    tradeoffs: 'Starting small with 3 core nodes keeps early iterations fast.'
  },
  NO_ENTRY_POINT: {
    category: 'Structural',
    title: 'No public entry point defined',
    whyItMatters: 'Without a Client, DNS, CDN, or API Gateway, external traffic entry is undefined.',
    recommendation: 'Add a Client or API Gateway node and connect it to your compute layer.',
    impact: 'Unclear trust boundary and routing path.',
    tradeoffs: 'Adding an API Gateway introduces ~5-15ms hop latency in exchange for centralized auth and rate limiting.'
  },
  DISCONNECTED_NODE: {
    category: 'Structural',
    title: 'Disconnected component(s) on canvas',
    whyItMatters: 'Orphaned nodes never receive or emit traffic and skew cost/complexity.',
    recommendation: 'Connect each component into the request/data flow or remove unused nodes.',
    impact: 'Dead infrastructure with no effect on modeled throughput.',
    tradeoffs: 'Removing unused components simplifies operations.'
  },
  UNREACHABLE_NODE: {
    category: 'Structural',
    title: 'Component(s) unreachable from entry point',
    whyItMatters: 'Components unreachable from entry points cannot serve user requests.',
    recommendation: 'Wire an incoming path from an entry point or upstream service.',
    impact: 'Part of the system is effectively dead code.',
    tradeoffs: 'Explicit edges make data flow auditable.'
  },
  DUPLICATE_EDGE: {
    category: 'Structural',
    title: 'Duplicate connection between components',
    whyItMatters: 'Duplicate edges clutter the topology and confuse flow tracing.',
    recommendation: 'Remove redundant parallel edges between the same source and target.',
    impact: 'Ambiguous topology representation.',
    tradeoffs: 'Single directed edges keep dependency graphs clean.'
  },
  UNINTENDED_CYCLE: {
    category: 'Structural',
    title: 'Circular dependency detected',
    whyItMatters: 'Cyclic service dependencies can cause cascading timeouts and retry storms.',
    recommendation: 'Break the cycle using an async Queue/Kafka topic or clear service hierarchy.',
    impact: 'High risk of cascading failure under load.',
    tradeoffs: 'Async decoupling adds eventual consistency.'
  },
  APP_WITHOUT_DB_PATH: {
    category: 'Reliability',
    title: 'Application server has no path to a data store',
    whyItMatters: 'Stateless app servers cannot persist state without reaching a SQL or NoSQL database.',
    recommendation: 'Connect the Application Server to a SQL or NoSQL Database.',
    impact: 'Blocks workload simulation (422) and persistence.',
    tradeoffs: 'Direct DB connections require connection pooling.'
  },
  MULTIPLE_SERVERS_NO_LB: {
    category: 'Scalability',
    title: 'Multiple application servers without a Load Balancer',
    whyItMatters: 'Without a Load Balancer, traffic cannot be distributed evenly across instances.',
    recommendation: 'Place a Load Balancer in front of your Application Server nodes.',
    impact: 'Uneven load and single-instance saturation.',
    tradeoffs: 'Load balancers add a small network hop for high availability.'
  },
  QUEUE_WITHOUT_CONSUMER: {
    category: 'Reliability',
    title: 'Queue or Kafka topic has no consumer',
    whyItMatters: 'Messages published to an unconsumed queue accumulate indefinitely.',
    recommendation: 'Connect a Background Worker or Application Server as a consumer.',
    impact: 'Unbounded backlog and dropped/delayed async jobs.',
    tradeoffs: 'Workers require idempotent job handlers.'
  },
  DB_WITHOUT_CACHE: {
    category: 'Performance',
    title: 'Database has no Redis cache in the read path',
    whyItMatters: 'Every read hits the primary database directly, exhausting QPS capacity early.',
    recommendation: 'Add a Redis Cache node to offload hot reads.',
    impact: 'Higher p95 latency and lower peak throughput under read-heavy traffic.',
    tradeoffs: 'Caching requires invalidation strategy and TTL tuning.'
  }
};

function labelMap(nodes) {
  return new Map(nodes.map((n) => [n.id, String(n?.data?.label || n.id)]));
}

function nodeType(node) {
  return String(node?.data?.type || '');
}

function buildSuggestedChange(ruleCode, item, nodes, edges) {
  const byType = (types) => nodes.filter((n) => types.includes(nodeType(n)));
  const entry = byType(['client', 'dns', 'cdn', 'apiGateway'])[0];
  const lb = byType(['loadBalancer'])[0];
  const apps = byType(['appServer']);
  const dbs = byType(['database', 'nosql']);
  const workers = byType(['worker']);

  switch (ruleCode) {
    case 'NO_ENTRY_POINT': {
      const target = lb || apps[0] || nodes[0];
      if (!target) return null;
      const operations = [
        {
          op: 'add_node',
          tempId: '__new_gateway__',
          nodeType: 'apiGateway',
          label: 'API Gateway',
          position: { x: Math.max(40, (target.position?.x ?? 240) - 220), y: target.position?.y ?? 140 }
        },
        { op: 'add_edge', source: '__new_gateway__', target: target.id }
      ];
      return { summary: `Add an API Gateway and connect it to ${target.data?.label || target.id}.`, operations };
    }

    case 'DISCONNECTED_NODE':
    case 'UNREACHABLE_NODE': {
      const upstream = lb || apps[0] || entry;
      const targetId = item.nodeIds?.[0];
      if (!upstream || !targetId || upstream.id === targetId) return null;
      const target = nodes.find((n) => n.id === targetId);
      if (!target) return null;
      return {
        summary: `Connect ${upstream.data?.label || upstream.id} to ${target.data?.label || target.id}.`,
        operations: [{ op: 'add_edge', source: upstream.id, target: target.id }]
      };
    }

    case 'DUPLICATE_EDGE': {
      const seen = new Set();
      const dupes = [];
      for (const edge of edges) {
        const key = `${edge.source}->${edge.target}`;
        if (seen.has(key)) dupes.push(edge.id);
        else seen.add(key);
      }
      if (!dupes.length) return null;
      return {
        summary: `Remove ${dupes.length} duplicate edge(s).`,
        operations: dupes.slice(0, 10).map((edgeId) => ({ op: 'remove_edge', edgeId }))
      };
    }

    case 'APP_WITHOUT_DB_PATH': {
      const appId = item.nodeIds?.[0] || apps[0]?.id;
      const app = nodes.find((n) => n.id === appId);
      if (!app) return null;
      if (dbs[0]) {
        return {
          summary: `Connect ${app.data?.label || app.id} to ${dbs[0].data?.label || dbs[0].id}.`,
          operations: [{ op: 'add_edge', source: app.id, target: dbs[0].id }]
        };
      }
      return {
        summary: `Add a Primary Database and connect ${app.data?.label || app.id} to it.`,
        operations: [
          {
            op: 'add_node',
            tempId: '__new_db__',
            nodeType: 'database',
            label: 'Primary Database',
            position: { x: (app.position?.x ?? 360) + 220, y: (app.position?.y ?? 140) + 60 }
          },
          { op: 'add_edge', source: app.id, target: '__new_db__' }
        ]
      };
    }

    case 'MULTIPLE_SERVERS_NO_LB': {
      if (apps.length < 2) return null;
      const avgX = Math.round(apps.reduce((s, n) => s + (n.position?.x ?? 360), 0) / apps.length);
      const avgY = Math.round(apps.reduce((s, n) => s + (n.position?.y ?? 140), 0) / apps.length);
      const operations = [
        {
          op: 'add_node',
          tempId: '__new_lb__',
          nodeType: 'loadBalancer',
          label: 'Load Balancer',
          position: { x: Math.max(40, avgX - 200), y: avgY }
        }
      ];
      if (entry) {
        operations.push({ op: 'add_edge', source: entry.id, target: '__new_lb__' });
      }
      for (const app of apps.slice(0, 10)) {
        operations.push({ op: 'add_edge', source: '__new_lb__', target: app.id });
      }
      return {
        summary: `Insert a Load Balancer in front of ${apps.length} Application Server nodes.`,
        operations
      };
    }

    case 'QUEUE_WITHOUT_CONSUMER': {
      const queueId = item.nodeIds?.[0];
      const queue = nodes.find((n) => n.id === queueId);
      if (!queue) return null;
      const consumer = workers[0] || apps[0];
      if (consumer) {
        return {
          summary: `Connect ${queue.data?.label || queue.id} to ${consumer.data?.label || consumer.id}.`,
          operations: [{ op: 'add_edge', source: queue.id, target: consumer.id }]
        };
      }
      return {
        summary: `Add a Background Worker consumer for ${queue.data?.label || queue.id}.`,
        operations: [
          {
            op: 'add_node',
            tempId: '__new_worker__',
            nodeType: 'worker',
            label: 'Background Worker',
            position: { x: (queue.position?.x ?? 420) + 220, y: queue.position?.y ?? 160 }
          },
          { op: 'add_edge', source: queue.id, target: '__new_worker__' }
        ]
      };
    }

    case 'DB_WITHOUT_CACHE': {
      const upstream = apps[0] || lb || entry;
      const db = dbs[0];
      if (!upstream) return null;
      const operations = [
        {
          op: 'add_node',
          tempId: '__new_redis__',
          nodeType: 'redis',
          label: 'Redis Cache',
          position: {
            x: (db?.position?.x ?? (upstream.position?.x ?? 360) + 220),
            y: Math.max(20, (db?.position?.y ?? upstream.position?.y ?? 180) - 130)
          }
        },
        { op: 'add_edge', source: upstream.id, target: '__new_redis__' }
      ];
      return {
        summary: `Add a Redis Cache connected from ${upstream.data?.label || upstream.id}.`,
        operations
      };
    }

    default:
      return null;
  }
}

export function applySuggestedChangeOperations(architecture, rawSuggestedChange, { deterministicIds = false } = {}) {
  const parsed = suggestedChangeSchema.safeParse(rawSuggestedChange);
  if (!parsed.success) {
    const err = new Error(parsed.error.issues[0]?.message || 'Invalid suggestedChange operations.');
    err.statusCode = 400;
    err.code = 'INVALID_OPERATIONS';
    throw err;
  }

  const nextNodes = (architecture.nodes || []).map((n) => ({
    ...n,
    position: { ...(n.position || { x: 0, y: 0 }) },
    data: { ...(n.data || {}) }
  }));
  let nextEdges = (architecture.edges || []).map((e) => ({ ...e }));

  const tempIdToRealId = new Map();
  const addedNodes = [];
  const addedEdges = [];
  const removedEdges = [];
  const updatedNodes = [];
  let seq = 1;
  const makeId = (prefix) => (deterministicIds ? `${prefix}-preview-${seq++}` : `${prefix}-${crypto.randomUUID().slice(0, 8)}`);

  for (const op of parsed.data.operations) {
    if (op.op === 'add_node') {
      const realId = makeId(op.nodeType);
      tempIdToRealId.set(op.tempId, realId);
      const newNode = {
        id: realId,
        type: 'architectureNode',
        position: op.position,
        data: { label: op.label, type: op.nodeType }
      };
      nextNodes.push(newNode);
      addedNodes.push(newNode);
    } else if (op.op === 'add_edge') {
      const source = tempIdToRealId.get(op.source) || op.source;
      const target = tempIdToRealId.get(op.target) || op.target;
      const sourceExists = nextNodes.some((n) => n.id === source);
      const targetExists = nextNodes.some((n) => n.id === target);
      if (!sourceExists || !targetExists) {
        const err = new Error('Edge operation references a missing component.');
        err.statusCode = 400;
        err.code = 'INVALID_OPERATIONS';
        throw err;
      }
      const alreadyExists = nextEdges.some((e) => e.source === source && e.target === target);
      if (!alreadyExists) {
        const edge = { id: makeId('edge'), source, target };
        nextEdges.push(edge);
        addedEdges.push(edge);
      }
    } else if (op.op === 'remove_edge') {
      const targetEdge = nextEdges.find((e) => e.id === op.edgeId);
      if (targetEdge) {
        nextEdges = nextEdges.filter((e) => e.id !== op.edgeId);
        removedEdges.push(targetEdge);
      }
    } else if (op.op === 'update_node') {
      const node = nextNodes.find((n) => n.id === op.nodeId);
      if (!node) {
        const err = new Error(`Target node ${op.nodeId} does not exist.`);
        err.statusCode = 400;
        err.code = 'INVALID_OPERATIONS';
        throw err;
      }
      if (op.label) {
        node.data.label = op.label;
      }
      updatedNodes.push(node);
    }
  }

  return {
    nodes: nextNodes,
    edges: nextEdges,
    diff: {
      addedNodes,
      addedEdges,
      removedEdges,
      updatedNodes
    }
  };
}

/**
 * Rules-based analyzer over a saved architecture graph and optional latest simulation run.
 */
export function analyzeArchitecture(architecture, latestSimulationRun = null) {
  const nodes = Array.isArray(architecture?.nodes) ? architecture.nodes : [];
  const edges = Array.isArray(architecture?.edges) ? architecture.edges : [];
  const names = labelMap(nodes);
  const validation = validateArchitectureGraph(architecture);
  const findings = [];

  for (const item of [...validation.errors, ...validation.warnings]) {
    const meta = RULE_DETAILS[item.code] || {
      category: 'Structural',
      title: item.message,
      whyItMatters: 'Affects architectural correctness.',
      recommendation: 'Inspect the highlighted components in Studio.',
      impact: 'May degrade reliability or scalability.',
      tradeoffs: 'Review trade-offs before changing.'
    };
    const affectedNames = item.nodeIds.map((id) => names.get(id) || id);
    const suggestedChange = buildSuggestedChange(item.code, item, nodes, edges);
    findings.push({
      id: `${item.code}-${item.nodeIds.join('_') || 'global'}`,
      ruleId: item.code,
      severity: item.severity,
      category: meta.category,
      title: meta.title,
      explanation: item.message,
      affected: affectedNames.length ? affectedNames.join(', ') : 'Architecture graph',
      componentIds: item.nodeIds,
      whyItMatters: meta.whyItMatters,
      recommendation: meta.recommendation,
      evidence: `Structural rule ${item.code} triggered on ${nodes.length} component(s).`,
      assumptions: 'Static topology analysis of saved nodes and directed edges.',
      impact: meta.impact,
      tradeoffs: meta.tradeoffs,
      suggestedChange,
      action: null
    });
  }

  if (validation.valid && nodes.length > 0) {
    findings.push({
      id: 'STRUCTURAL_PASS',
      ruleId: 'STRUCTURAL_PASS',
      severity: 'passed',
      category: 'Structural',
      title: 'Core request and data flow verified',
      explanation: 'Entry point, compute, and persistence paths passed all structural checks.',
      affected: 'Full topology',
      componentIds: [],
      whyItMatters: 'Valid topology ensures requests can route from entry to storage.',
      recommendation: 'Run a workload simulation to verify capacity under peak RPS.',
      evidence: `${nodes.length} component(s) validated with 0 structural errors.`,
      assumptions: 'Static graph connectivity rules.',
      impact: 'Ready for capacity modeling.',
      tradeoffs: 'Static checks do not measure runtime latency.',
      suggestedChange: null,
      action: null
    });
  }

  if (latestSimulationRun?.results) {
    const sim = latestSimulationRun.results;
    const ranAt = latestSimulationRun.createdAt
      ? new Date(latestSimulationRun.createdAt).toISOString()
      : 'latest run';

    if (sim.rejectedRequestsRps > 0) {
      findings.push({
        id: 'SIM_REJECTED_REQUESTS',
        ruleId: 'SIM_REJECTED_REQUESTS',
        severity: 'error',
        category: 'Reliability',
        title: `Modeled traffic drops ${sim.rejectedRequestsRps} req/s`,
        explanation: `At ${latestSimulationRun.inputs?.incomingRps ?? '?'} req/s, capacity saturates and rejects ${sim.rejectedRequestsRps} req/s.`,
        affected: sim.bottleneck || 'Saturated tier',
        componentIds: [],
        whyItMatters: 'Dropped requests directly cause 5xx/429 errors for end users.',
        recommendation: 'Increase server instances, raise DB QPS, add Redis caching, or buffer writes with a Queue.',
        evidence: `Simulation (${ranAt}): throughput=${sim.throughputRps} req/s, rejected=${sim.rejectedRequestsRps} req/s.`,
        assumptions: (sim.assumptions || []).join(' '),
        impact: 'User-visible errors under peak load.',
        tradeoffs: 'Scaling instances or adding queues increases infrastructure cost.',
        suggestedChange: null,
        action: null
      });
    }

    if (sim.bottleneck) {
      findings.push({
        id: 'SIM_BOTTLENECK',
        ruleId: 'SIM_BOTTLENECK',
        severity: 'warning',
        category: 'Scalability',
        title: `Bottleneck identified: ${sim.bottleneck}`,
        explanation: `${sim.bottleneck} is the first tier to reach capacity in your latest simulation.`,
        affected: sim.bottleneck,
        componentIds: [],
        whyItMatters: 'Improving other tiers will not increase throughput until the bottleneck is relieved.',
        recommendation: sim.bottleneck === 'Database'
          ? 'Improve cache hit rate, add read replicas, or shard/partition hot tables.'
          : 'Scale Application Server instances or optimize per-request CPU work.',
        evidence: `Simulation (${ranAt}): p95=${sim.estimatedP95LatencyMs} ms, bottleneck=${sim.bottleneck}.`,
        assumptions: (sim.assumptions || []).join(' '),
        impact: 'Caps maximum system throughput.',
        tradeoffs: 'Horizontal scaling adds coordination overhead.',
        suggestedChange: null,
        action: null
      });
    } else {
      findings.push({
        id: 'SIM_CAPACITY_HEALTHY',
        ruleId: 'SIM_CAPACITY_HEALTHY',
        severity: 'passed',
        category: 'Performance',
        title: 'Latest simulation shows healthy capacity headroom',
        explanation: `Modeled throughput (${sim.throughputRps} req/s) meets demand with ${sim.estimatedP95LatencyMs} ms p95 latency.`,
        affected: 'Modeled workload',
        componentIds: [],
        whyItMatters: 'Confirms current capacity assumptions handle expected traffic.',
        recommendation: 'Test a 2x spike scenario in Simulations to check burst headroom.',
        evidence: `Simulation (${ranAt}): 0 rejected req/s, p95=${sim.estimatedP95LatencyMs} ms.`,
        assumptions: (sim.assumptions || []).join(' '),
        impact: 'Meets modeled SLO targets.',
        tradeoffs: 'Verify assumptions against real benchmarks.',
        suggestedChange: null,
        action: null
      });
    }
  } else if (nodes.length > 0) {
    findings.push({
      id: 'NO_SIMULATION_YET',
      ruleId: 'NO_SIMULATION_YET',
      severity: 'suggestion',
      category: 'Optimization',
      title: 'Run a workload simulation for utilization insights',
      explanation: 'No simulation run is recorded for this architecture yet.',
      affected: 'Capacity model',
      componentIds: [],
      whyItMatters: 'Combining structural rules with load simulation reveals bottlenecks before coding.',
      recommendation: 'Open Simulations and run a workload against this design.',
      evidence: '0 simulation runs found in database.',
      assumptions: 'Analyzer incorporates latest SimulationRun metrics when present.',
      impact: 'Missing runtime utilization & latency estimates.',
      tradeoffs: 'Takes a few seconds to configure assumptions.',
      suggestedChange: null,
      action: { type: 'navigate', target: 'simulations', label: 'Go to Simulations' }
    });
  }

  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.filter((f) => f.severity === 'warning').length;
  const passed = findings.filter((f) => f.severity === 'passed').length;
  const suggestions = findings.filter((f) => f.severity === 'suggestion').length;
  const score = Math.max(0, Math.min(100, 100 - errors * 15 - warnings * 5));

  return {
    findings,
    summary: { errors, warnings, passed, suggestions, score },
    status: errors > 0 ? 'Completed with errors' : 'Completed'
  };
}
