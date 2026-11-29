export type AnalysisSeverity = "error" | "warning" | "passed" | "suggestion"

export type AnalysisCategory = "Structural" | "Configuration" | "Scalability" | "Reliability" | "Performance" | "Optimization"

export type AnalysisStatus = "not-analyzed" | "analyzing" | "completed" | "completed-with-errors" | "failed" | "no-architecture"

export type ReviewState = "open" | "reviewed" | "dismissed"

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
