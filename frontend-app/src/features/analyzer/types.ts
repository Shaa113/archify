export type AnalysisSeverity = "error" | "warning" | "passed" | "suggestion"

export type AnalysisCategory = "Structural" | "Configuration" | "Scalability" | "Reliability" | "Performance" | "Optimization"

export type AnalysisStatus = "not-analyzed" | "analyzing" | "completed" | "completed-with-errors" | "failed" | "no-architecture"

export type ReviewState = "open" | "reviewed" | "dismissed"

export interface SuggestedChangeOperation {
  op: "add_node" | "add_edge" | "remove_edge" | "update_node"
  tempId?: string
  nodeType?: string
  label?: string
  position?: { x: number; y: number }
  source?: string
  target?: string
  edgeId?: string
  nodeId?: string
}

export interface SuggestedChange {
  summary: string
  operations: SuggestedChangeOperation[]
}

export interface FindingAction {
  type: "navigate"
  target: "simulations" | "studio" | "validation"
  label: string
}

export interface SuggestedChangeDiff {
  addedNodes: Array<{ id: string; data?: { label?: string; type?: string } }>
  addedEdges: Array<{ id: string; source: string; target: string }>
  removedEdges: Array<{ id: string; source: string; target: string }>
  updatedNodes: Array<{ id: string; data?: { label?: string; type?: string } }>
}

export interface AnalyzerFinding {
  id: string
  ruleId: string
  severity: AnalysisSeverity
  category: AnalysisCategory
  title: string
  explanation: string
  affected: string
  componentIds: string[]
  whyItMatters: string
  recommendation: string
  evidence: string
  assumptions: string
  impact: string
  tradeoffs: string
  path?: string
  relatedIds?: string[]
  suggestedChange?: SuggestedChange | null
  action?: FindingAction | null
}

export interface AnalysisRun {
  id: string
  analyzedAt: string
  revision: string
  errors: number
  warnings: number
  passed: number
  status: "Completed" | "Completed with errors"
}
