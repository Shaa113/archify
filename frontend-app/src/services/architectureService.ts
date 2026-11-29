import { apiRequest } from "./apiClient"

export interface ArchitectureSummary {
  _id: string
  name: string
  description: string
  nodeCount: number
  createdAt: string
  updatedAt: string
}

export interface SavedArchitecture extends ArchitectureSummary {
  nodes: unknown[]
  edges: unknown[]
}

interface ArchitectureListResponse {
  status: string
  architectures: ArchitectureSummary[]
}

interface ArchitectureResponse {
  status: string
  architecture: SavedArchitecture
}

interface DeleteResponse {
  status: string
  message: string
}

export async function listArchitectures() {
  const response = await apiRequest<ArchitectureListResponse>("/api/architectures")
  return response.architectures
}

export async function getArchitecture(id: string) {
  const response = await apiRequest<ArchitectureResponse>(`/api/architectures/${id}`)
  return response.architecture
}

export async function saveArchitecture(
  architecture: Pick<SavedArchitecture, "name" | "description" | "nodes" | "edges">,
  id?: string,
) {
  const response = await apiRequest<ArchitectureResponse>(
    id ? `/api/architectures/${id}` : "/api/architectures",
    {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(architecture),
    },
  )
  return response.architecture
}

export async function renameArchitecture(id: string, name: string) {
  const response = await apiRequest<ArchitectureResponse>(`/api/architectures/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  })
  return response.architecture
}

export async function deleteArchitecture(id: string) {
  return apiRequest<DeleteResponse>(`/api/architectures/${id}`, {
    method: "DELETE",
  })
}

export interface ValidationFinding {
  code: string
  severity: "error" | "warning"
  message: string
  nodeIds: string[]
}

export interface ValidationReport {
  valid: boolean
  errors: ValidationFinding[]
  warnings: ValidationFinding[]
}

export async function validateArchitecture(id: string) {
  return apiRequest<ValidationReport & { status: string }>(`/api/architectures/${id}/validate`, {
    method: "POST",
  })
}
