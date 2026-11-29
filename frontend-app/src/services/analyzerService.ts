import { apiRequest } from "./apiClient"
import type { AnalysisRun, AnalyzerFinding, ReviewState } from "../features/analyzer/types"

export interface AnalysisResponse {
  id: string
  architectureId?: string
  findings: AnalyzerFinding[]
  reviews?: Record<string, ReviewState>
  summary?: {
    errors: number
    warnings: number
    passed: number
    suggestions: number
    score: number
  }
  analyzedAt: string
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
}
