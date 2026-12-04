import { env } from "../config/env"

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message)
  }
}

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

const AUTH_CREDENTIAL_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/session",
  "/api/auth/logout",
  "/api/auth/password",
  "/api/auth/account",
])

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const headers = new Headers(options?.headers)
  if (options?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      ...options,
      headers,
      credentials: "include",
    })
  } catch {
    throw new ApiError(
      "The backend could not be reached. Check the service and try again.",
    )
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null)
    if (response.status === 401 && !AUTH_CREDENTIAL_PATHS.has(path)) {
      unauthorizedHandler?.()
    }
    const fallbackMessage =
      response.status >= 502 && response.status <= 504
        ? "The servers are waking up from sleep. Wait 15–20 seconds and try again."
        : `Request failed with status ${response.status}.`
    throw new ApiError(
      errorBody?.message || fallbackMessage,
      response.status,
    )
  }
  return response.json() as Promise<T>
}
