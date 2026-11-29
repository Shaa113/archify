import { z } from 'zod';

const nodeSchema = z.object({
  id: z.string().min(1).max(100),
  position: z.object({ x: z.number().finite(), y: z.number().finite() }),
  data: z.record(z.string(), z.unknown())
}).passthrough();

const edgeSchema = z.object({
  id: z.string().min(1).max(100),
  source: z.string().min(1).max(100),
  target: z.string().min(1).max(100)
}).passthrough();

const architectureSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(''),
  nodes: z.array(nodeSchema).max(500),
  edges: z.array(edgeSchema).max(1000)
});

export const simulationInputSchema = z.object({
  incomingRps: z.number().positive().max(10_000_000),
  durationSeconds: z.number().int().positive().max(86_400),
  serverCapacityRps: z.number().positive().max(1_000_000),
  serverInstances: z.number().int().positive().max(10_000),
  databaseCapacityQps: z.number().positive().max(10_000_000),
  cacheHitRatePercent: z.number().min(0).max(100),
  queriesPerRequest: z.number().positive().max(100)
});

export function simulateArchitecture(architectureValue, inputValue) {
  const architectureResult = architectureSchema.safeParse(architectureValue);
  if (!architectureResult.success) {
    return { success: false, message: architectureResult.error.issues[0]?.message || 'Architecture is invalid.' };
  }
  const inputResult = simulationInputSchema.safeParse(inputValue);
  if (!inputResult.success) {
    return { success: false, message: inputResult.error.issues[0]?.message || 'Simulation inputs are invalid.' };
  }

  const architecture = architectureResult.data;
  const inputs = inputResult.data;
  const types = architecture.nodes.map((node) => node.data.type);
  const hasApplicationServer = types.includes('appServer');
  const dataStoreCount = types.filter((type) => type === 'database' || type === 'nosql').length;
  const hasDatabase = dataStoreCount > 0;
  if (!hasApplicationServer || !hasDatabase) {
    return {
      success: false,
      message: 'A supported simulation needs at least one application server and one database (SQL or NoSQL).'
    };
  }

  const adjacency = new Map(architecture.nodes.map((node) => [node.id, []]));
  for (const edge of architecture.edges) adjacency.get(edge.source)?.push(edge.target);
  const databaseNodeIds = new Set(architecture.nodes
    .filter((node) => node.data.type === 'database' || node.data.type === 'nosql')
    .map((node) => node.id));
  const serverNodeIds = architecture.nodes
    .filter((node) => node.data.type === 'appServer')
    .map((node) => node.id);
  const reachesDataStore = serverNodeIds.some((serverId) => {
    const visited = new Set();
    const pending = [serverId];
    while (pending.length) {
      const current = pending.pop();
      if (databaseNodeIds.has(current)) return true;
      if (visited.has(current)) continue;
      visited.add(current);
      pending.push(...(adjacency.get(current) ?? []));
    }
    return false;
  });
  if (!reachesDataStore) {
    return {
      success: false,
      message: 'Connect at least one application server to a SQL or NoSQL database before simulating.'
    };
  }

  const serverCount = types.filter((type) => type === 'appServer').length;
  const databaseCount = dataStoreCount;
  const cacheCount = types.filter((type) => type === 'redis').length;
  const queueCount = types.filter((type) => type === 'queue' || type === 'kafka').length;
  const hasLoadBalancer = types.includes('loadBalancer');
  const warnings = [];
  if (serverCount > 1 && !hasLoadBalancer) {
    warnings.push('Multiple application servers detected without a load balancer; modeled throughput assumes even traffic distribution.');
  }
  const cacheHitRate = cacheCount ? inputs.cacheHitRatePercent / 100 : 0;
  const serverCapacityRps = inputs.serverCapacityRps * serverCount * inputs.serverInstances;
  const databaseCapacityQps = inputs.databaseCapacityQps * databaseCount;
  const databaseQueriesPerRequest = (1 - cacheHitRate) * inputs.queriesPerRequest;
  const databaseLimitedRps = databaseQueriesPerRequest === 0
    ? Number.POSITIVE_INFINITY
    : databaseCapacityQps / databaseQueriesPerRequest;
  const throughputRps = Math.min(inputs.incomingRps, serverCapacityRps, databaseLimitedRps);
  const databaseQueriesRps = throughputRps * databaseQueriesPerRequest;
  const serverUtilizationPercent = throughputRps / serverCapacityRps * 100;
  const databaseUtilizationPercent = databaseQueriesRps / databaseCapacityQps * 100;
  const peakUtilizationPercent = Math.max(serverUtilizationPercent, databaseUtilizationPercent);
  const excessRequestsRps = Math.max(0, inputs.incomingRps - throughputRps);
  const rejectedRequestsRps = queueCount ? 0 : excessRequestsRps;
  const bottleneck = serverCapacityRps <= databaseLimitedRps
    ? (serverCapacityRps < inputs.incomingRps ? 'Application server fleet' : null)
    : (databaseLimitedRps < inputs.incomingRps ? 'Database' : null);
  const estimatedP95LatencyMs = Math.round(
    40 + (1 - cacheHitRate) * 40 + 25 / Math.max(0.01, 1 - peakUtilizationPercent / 100)
  );

  return {
    success: true,
    results: {
      throughputRps: Math.round(throughputRps),
      estimatedP95LatencyMs: Math.min(estimatedP95LatencyMs, 10_000),
      rejectedRequestsRps: Math.round(rejectedRequestsRps),
      cacheHitRatePercent: Math.round(cacheHitRate * 100),
      queueDepthEstimate: queueCount ? Math.ceil(excessRequestsRps * inputs.durationSeconds) : null,
      bottleneck,
      warnings,
      components: [
        {
          type: 'appServer',
          count: serverCount,
          capacityRps: Math.round(serverCapacityRps),
          utilizationPercent: Math.min(100, Math.round(serverUtilizationPercent))
        },
        {
          type: 'database',
          count: databaseCount,
          capacityQps: Math.round(databaseCapacityQps),
          utilizationPercent: Math.min(100, Math.round(databaseUtilizationPercent))
        }
      ],
      assumptions: [
        `Each application server is modeled at ${inputs.serverCapacityRps} requests/second per configured instance.`,
        `Each admitted request produces ${inputs.queriesPerRequest} database queries before cache hits.`,
        cacheCount
          ? `The configured ${inputs.cacheHitRatePercent}% cache hit rate reduces database queries.`
          : 'No cache component is present, so the modeled cache hit rate is 0%.',
        'Latency is a simplified estimate: 40 ms application time, 40 ms uncached-query overhead, plus a bottleneck utilization penalty.'
      ]
    }
  };
}
