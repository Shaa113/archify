import { env } from "../config/env"
import { getAuthToken } from "./authToken"

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message)
  }
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const headers = new Headers(options?.headers)
  if (options?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  const token = getAuthToken()
  if (token) headers.set("Authorization", `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      "The backend could not be reached. Check the service and try again.",
    )
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null)
    throw new ApiError(
      errorBody?.message || `Request failed with status ${response.status}.`,
      response.status,
    )
  }
  return response.json() as Promise<T>
}
