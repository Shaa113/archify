import { apiRequest } from "./apiClient"

export interface SimulationInputs {
  architectureId: string
  incomingRps: number
  durationSeconds: number
  serverCapacityRps: number
  serverInstances: number
  databaseCapacityQps: number
  cacheHitRatePercent: number
  queriesPerRequest: number
}

export interface SimulationResult {
  throughputRps: number
  estimatedP95LatencyMs: number
  rejectedRequestsRps: number
  cacheHitRatePercent: number
  queueDepthEstimate: number | null
  bottleneck: string | null
  components: {
    type: string
    count: number
    capacityRps?: number
    capacityQps?: number
    utilizationPercent: number
  }[]
  assumptions: string[]
}

export interface SimulationRun {
  _id: string
  createdAt: string
  inputs: Omit<SimulationInputs, "architectureId">
  results: SimulationResult
}

export async function runSimulation(inputs: SimulationInputs) {
  const response = await apiRequest<{ run: SimulationRun }>("/api/simulations", {
    method: "POST",
    body: JSON.stringify(inputs),
  })
  return response.run
}

export async function listSimulationRuns(architectureId?: string) {
  const response = await apiRequest<{ runs: SimulationRun[] }>(
    architectureId
      ? `/api/simulations?architectureId=${encodeURIComponent(architectureId)}`
      : "/api/simulations",
  )
  return response.runs
}