import { apiRequest } from "./apiClient"
import type { AnalysisRun, AnalyzerFinding } from "../features/analyzer/types"

export interface AnalysisResponse {
  id: string
  findings: AnalyzerFinding[]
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
}
