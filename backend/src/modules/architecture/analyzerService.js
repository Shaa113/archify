import { validateArchitectureGraph } from './graphValidationService.js';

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

/**
 * Rules-based analyzer over a saved architecture graph and optional latest simulation run.
 */
export function analyzeArchitecture(architecture, latestSimulationRun = null) {
  const nodes = Array.isArray(architecture?.nodes) ? architecture.nodes : [];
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
      tradeoffs: meta.tradeoffs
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
      tradeoffs: 'Static checks do not measure runtime latency.'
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
        tradeoffs: 'Scaling instances or adding queues increases infrastructure cost.'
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
        tradeoffs: 'Horizontal scaling adds coordination overhead.'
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
        tradeoffs: 'Verify assumptions against real benchmarks.'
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
      tradeoffs: 'Takes a few seconds to configure assumptions.'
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
