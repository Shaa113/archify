import { apiRequest } from "./apiClient"
import type {
  AnalysisRun,
  AnalyzerFinding,
  ReviewState,
  SuggestedChangeDiff,
} from "../features/analyzer/types"

export interface AnalysisResponse {
  id: string
  architectureId?: string
  findings: AnalyzerFinding[]
  reviews?: Record<string, ReviewState>
  appliedFindingIds?: string[]
  summary?: {
    errors: number
    warnings: number
    passed: number
    suggestions: number
    score: number
  }
  analyzedAt: string
}

export interface PreviewChangeResponse {
  status: string
  summary: string
  diff: SuggestedChangeDiff
  resultingArchitecture: {
    nodes: unknown[]
    edges: unknown[]
  }
}

export interface ApplyChangeResponse {
  status: string
  appliedFindingId: string
  diff: SuggestedChangeDiff
  architecture: {
    _id: string
    name: string
    description: string
    nodes: unknown[]
    edges: unknown[]
  }
  validation: {
    valid: boolean
    errors: unknown[]
    warnings: unknown[]
  }
}

export const analyzerService = {
  analyze: (architectureId: string) =>
    apiRequest<AnalysisResponse>(
      `/api/architectures/${architectureId}/analyze`,
      { method: "POST" },
    ),
  getLatest: (architectureId: string) =>
    apiRequest<AnalysisResponse>(
      `/api/architectures/${architectureId}/analysis`,
    ),
  getHistory: (architectureId: string) =>
    apiRequest<AnalysisRun[]>(
      `/api/architectures/${architectureId}/analysis/history`,
    ),
  getById: (analysisId: string) =>
    apiRequest<AnalysisResponse>(`/api/analysis/${analysisId}`),
  updateReview: (analysisId: string, findingId: string, state: ReviewState) =>
    apiRequest<AnalysisResponse>(`/api/analysis/${analysisId}/reviews`, {
      method: "PATCH",
      body: JSON.stringify({ findingId, state }),
    }),
  previewFinding: (analysisId: string, findingId: string) =>
    apiRequest<PreviewChangeResponse>(
      `/api/analysis/${analysisId}/findings/${encodeURIComponent(findingId)}/preview`,
      { method: "POST" },
    ),
  applyFinding: (analysisId: string, findingId: string) =>
    apiRequest<ApplyChangeResponse>(
      `/api/analysis/${analysisId}/findings/${encodeURIComponent(findingId)}/apply`,
      { method: "POST" },
    ),
}
