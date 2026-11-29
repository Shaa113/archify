import type { AnalysisRun, AnalyzerFinding } from "./types"

export const sampleFindings: AnalyzerFinding[] = [
  {
    id: "finding-unconnected",
    ruleId: "UNCONNECTED_COMPONENT",
    severity: "error",
    category: "Structural",
    title: "Unconnected application server",
    explanation:
      "An application server has no valid incoming traffic path. Requests may not reach this component.",
    affected: "App Server A",
    componentIds: ["3"],
    whyItMatters:
      "A service outside the request path cannot receive production traffic and may indicate an incomplete topology.",
    recommendation:
      "Connect it to the load balancer or another valid upstream component.",
    evidence:
      "No inbound edge from an entry point, gateway, or load-balancing component was found.",
    assumptions: "The server is expected to handle synchronous user traffic.",
    impact:
      "Requests intended for this service may be dropped or routed elsewhere.",
    tradeoffs:
      "Adding an upstream path increases routing complexity and may require health checks.",
    path: "Public DNS → API Gateway → App Server A",
    relatedIds: ["finding-spof"],
  },
  {
    id: "finding-db-capacity",
    ruleId: "DB_CAPACITY_RISK",
    severity: "warning",
    category: "Performance",
    title: "Potential database bottleneck",
    explanation:
      "The configured database capacity may be insufficient for the specified workload.",
    affected: "Primary Database",
    componentIds: ["5"],
    whyItMatters:
      "Sustained connection pressure can increase latency and reduce request throughput.",
    recommendation:
      "Review connection limits, database capacity, caching, and read-replica requirements.",
    evidence:
      "The modeled workload is 2,500 RPS while the configured query capacity is 1,800 operations per second.",
    assumptions:
      "Average requests produce one database operation and cache hit rate remains at 85%.",
    impact:
      "Peak traffic may produce queueing, elevated latency, or rejected connections.",
    tradeoffs:
      "Increasing capacity raises infrastructure cost; replicas add consistency and operational considerations.",
    path: "API Gateway → App Server A → Primary Database",
    relatedIds: ["finding-cache"],
  },
  {
    id: "finding-spof",
    ruleId: "SINGLE_POINT_OF_FAILURE",
    severity: "warning",
    category: "Reliability",
    title: "Potential single point of failure",
    explanation:
      "A critical component has no configured redundancy or failover path.",
    affected: "API Gateway",
    componentIds: ["2"],
    whyItMatters:
      "A single critical dependency can interrupt the entire request path if it becomes unavailable.",
    recommendation: "Evaluate replication, failover, or additional instances.",
    evidence:
      "One API Gateway instance is configured and no alternate ingress path is modeled.",
    assumptions:
      "The gateway configuration represents the intended deployment topology.",
    impact:
      "Gateway downtime could prevent all public requests from reaching services.",
    tradeoffs:
      "Redundancy adds cost and requires configuration synchronization.",
    path: "Public DNS → API Gateway",
  },
  {
    id: "finding-cache",
    ruleId: "CACHE_OPPORTUNITY",
    severity: "suggestion",
    category: "Optimization",
    title: "Caching opportunity",
    explanation:
      "A frequently accessed data path may benefit from caching, depending on its access pattern and consistency requirements.",
    affected: "App Server A → Primary Database",
    componentIds: ["3", "5"],
    whyItMatters:
      "A well-placed cache can reduce repeated database reads and improve tail latency.",
    recommendation:
      "Evaluate cache placement, hit-rate assumptions, and invalidation strategy.",
    evidence:
      "The primary read path reaches the database directly while a cache component is available in the graph.",
    assumptions:
      "A meaningful portion of reads are repeatable and tolerate bounded staleness.",
    impact: "Potentially lower database load and faster common reads.",
    tradeoffs:
      "Caching introduces invalidation complexity and possible stale reads.",
    path: "App Server A → Primary Database",
    relatedIds: ["finding-db-capacity"],
  },
  {
    id: "finding-route",
    ruleId: "GATEWAY_TARGET_CONFIGURED",
    severity: "passed",
    category: "Configuration",
    title: "Gateway target is configured",
    explanation:
      "The API Gateway has a valid target service and authentication policy.",
    affected: "API Gateway",
    componentIds: ["2"],
    whyItMatters:
      "Explicit targets make request routing inspectable and testable.",
    recommendation: "No change required. Recheck after route edits.",
    evidence: "A target URL, JWT policy, and rate limit are configured.",
    assumptions: "Configuration values reflect the intended environment.",
    impact: "The gateway configuration passes this static rule.",
    tradeoffs: "This check does not verify live upstream connectivity.",
  },
  {
    id: "finding-entry",
    ruleId: "ENTRY_POINT_PRESENT",
    severity: "passed",
    category: "Structural",
    title: "Public entry point is present",
    explanation:
      "The architecture includes a DNS entry point connected to the gateway.",
    affected: "Public DNS",
    componentIds: ["1"],
    whyItMatters: "A defined entry point makes public traffic paths explicit.",
    recommendation: "No change required.",
    evidence: "Public DNS has an outbound path to API Gateway.",
    assumptions: "Public DNS is the intended external entry point.",
    impact: "The primary entry-path rule passes.",
    tradeoffs: "This does not test DNS availability or propagation.",
  },
]

export const sampleHistory: AnalysisRun[] = [
  {
    id: "run-104",
    analyzedAt: "Today, 10:42 AM",
    revision: "v12 · Current draft",
    errors: 1,
    warnings: 2,
    passed: 21,
    status: "Completed with errors",
  },
  {
    id: "run-103",
    analyzedAt: "Yesterday, 4:18 PM",
    revision: "v11 · Saved",
    errors: 2,
    warnings: 3,
    passed: 19,
    status: "Completed with errors",
  },
  {
    id: "run-102",
    analyzedAt: "Jun 14, 2:06 PM",
    revision: "v10 · Saved",
    errors: 1,
    warnings: 4,
    passed: 18,
    status: "Completed with errors",
  },
]
