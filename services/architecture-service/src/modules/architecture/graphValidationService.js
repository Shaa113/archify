const ENTRY_TYPES = new Set(['client', 'dns', 'cdn', 'apiGateway']);
const DATA_STORE_TYPES = new Set(['database', 'nosql']);
const QUEUE_TYPES = new Set(['queue', 'kafka']);
const CONSUMER_TYPES = new Set(['worker', 'appServer']);

const nodeType = (node) => String(node?.data?.type || '');
const nodeLabel = (node) => String(node?.data?.label || node?.id || 'Component');

function buildAdjacency(nodes, edges) {
  const outgoing = new Map(nodes.map((n) => [n.id, []]));
  const incoming = new Map(nodes.map((n) => [n.id, []]));
  for (const edge of edges) {
    if (outgoing.has(edge.source) && outgoing.has(edge.target)) {
      outgoing.get(edge.source).push(edge.target);
      incoming.get(edge.target).push(edge.source);
    }
  }
  return { outgoing, incoming };
}

function reachableFrom(startIds, outgoing) {
  const visited = new Set();
  const stack = [...startIds];
  while (stack.length) {
    const id = stack.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    for (const next of outgoing.get(id) ?? []) {
      if (!visited.has(next)) stack.push(next);
    }
  }
  return visited;
}

function findCycleNodeIds(nodes, outgoing) {
  const state = new Map(); // 0 = unvisited, 1 = visiting, 2 = visited
  const cycleNodes = new Set();

  function dfs(id, trail) {
    state.set(id, 1);
    trail.push(id);
    for (const next of outgoing.get(id) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        const startIdx = trail.indexOf(next);
        for (let i = startIdx; i < trail.length; i += 1) {
          cycleNodes.add(trail[i]);
        }
      } else if (nextState === 0) {
        dfs(next, trail);
      }
    }
    trail.pop();
    state.set(id, 2);
  }

  for (const node of nodes) {
    if ((state.get(node.id) ?? 0) === 0) {
      dfs(node.id, []);
    }
  }
  return [...cycleNodes];
}

/**
 * Pure structural validation for an architecture graph.
 * Returns { valid, errors, warnings } with deterministic findings.
 */
export function validateArchitectureGraph(architecture) {
  const nodes = Array.isArray(architecture?.nodes) ? architecture.nodes : [];
  const edges = Array.isArray(architecture?.edges) ? architecture.edges : [];
  const errors = [];
  const warnings = [];

  if (nodes.length === 0) {
    errors.push({
      code: 'EMPTY_ARCHITECTURE',
      severity: 'error',
      message: 'Architecture has no components yet. Add at least an entry point, server, and database.',
      nodeIds: []
    });
    return { valid: false, errors, warnings };
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const { outgoing, incoming } = buildAdjacency(nodes, edges);

  // 1. Entry point check
  const entryNodes = nodes.filter((n) => ENTRY_TYPES.has(nodeType(n)));
  if (entryNodes.length === 0) {
    errors.push({
      code: 'NO_ENTRY_POINT',
      severity: 'error',
      message: 'Missing entry point: add a Client, DNS, CDN, or API Gateway.',
      nodeIds: []
    });
  }

  // 2. Orphan / disconnected nodes
  if (nodes.length > 1) {
    const isolated = nodes.filter(
      (n) => (outgoing.get(n.id)?.length ?? 0) === 0 && (incoming.get(n.id)?.length ?? 0) === 0
    );
    if (isolated.length > 0) {
      errors.push({
        code: 'DISCONNECTED_NODE',
        severity: 'error',
        message: `Disconnected component(s): ${isolated.map(nodeLabel).join(', ')}. Connect them to the request or data flow.`,
        nodeIds: isolated.map((n) => n.id)
      });
    } else if (entryNodes.length > 0) {
      const reached = reachableFrom(entryNodes.map((n) => n.id), outgoing);
      const unreachable = nodes.filter((n) => !reached.has(n.id));
      if (unreachable.length > 0) {
        errors.push({
          code: 'UNREACHABLE_NODE',
          severity: 'error',
          message: `Unreachable from entry point: ${unreachable.map(nodeLabel).join(', ')}.`,
          nodeIds: unreachable.map((n) => n.id)
        });
      }
    }
  }

  // 3. Duplicate edges
  const seenPairs = new Set();
  const duplicateNodeIds = new Set();
  for (const edge of edges) {
    const pair = `${edge.source}->${edge.target}`;
    if (seenPairs.has(pair)) {
      duplicateNodeIds.add(edge.source);
      duplicateNodeIds.add(edge.target);
    }
    seenPairs.add(pair);
  }
  if (duplicateNodeIds.size > 0) {
    errors.push({
      code: 'DUPLICATE_EDGE',
      severity: 'error',
      message: 'Duplicate connections detected between the same pair of components.',
      nodeIds: [...duplicateNodeIds]
    });
  }

  // 4. Unintended directed cycles
  const cycleNodeIds = findCycleNodeIds(nodes, outgoing);
  if (cycleNodeIds.length > 0) {
    errors.push({
      code: 'UNINTENDED_CYCLE',
      severity: 'error',
      message: `Circular dependency detected involving: ${cycleNodeIds.map((id) => nodeLabel(nodeById.get(id))).join(', ')}.`,
      nodeIds: cycleNodeIds
    });
  }

  // 5. App servers must have a path to a database
  const appServers = nodes.filter((n) => nodeType(n) === 'appServer');
  const dataStoreIds = new Set(nodes.filter((n) => DATA_STORE_TYPES.has(nodeType(n))).map((n) => n.id));
  for (const server of appServers) {
    const reached = reachableFrom([server.id], outgoing);
    const hitsDb = [...dataStoreIds].some((dbId) => reached.has(dbId));
    if (!hitsDb) {
      errors.push({
        code: 'APP_WITHOUT_DB_PATH',
        severity: 'error',
        message: `${nodeLabel(server)} has no path to a SQL or NoSQL database.`,
        nodeIds: [server.id]
      });
    }
  }

  // 6. Multiple app servers need a load balancer
  const hasLoadBalancer = nodes.some((n) => nodeType(n) === 'loadBalancer');
  if (appServers.length > 1 && !hasLoadBalancer) {
    errors.push({
      code: 'MULTIPLE_SERVERS_NO_LB',
      severity: 'error',
      message: 'Multiple Application Servers detected without a Load Balancer to distribute traffic.',
      nodeIds: appServers.map((n) => n.id)
    });
  }

  // 7. Queue or Kafka without a consumer
  const queues = nodes.filter((n) => QUEUE_TYPES.has(nodeType(n)));
  for (const q of queues) {
    const targets = outgoing.get(q.id) ?? [];
    const hasConsumer = targets.some((targetId) => CONSUMER_TYPES.has(nodeType(nodeById.get(targetId))));
    if (!hasConsumer) {
      errors.push({
        code: 'QUEUE_WITHOUT_CONSUMER',
        severity: 'error',
        message: `${nodeLabel(q)} has no connected consumer (Background Worker or Application Server).`,
        nodeIds: [q.id]
      });
    }
  }

  // 8. Database without cache in read path (warning)
  const caches = nodes.filter((n) => nodeType(n) === 'redis');
  if (dataStoreIds.size > 0 && caches.length === 0) {
    warnings.push({
      code: 'DB_WITHOUT_CACHE',
      severity: 'warning',
      message: 'Database has no Redis cache in the read path; read-heavy workloads may hit database QPS limits.',
      nodeIds: [...dataStoreIds]
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
