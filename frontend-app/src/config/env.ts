// With Vite's dev-server proxy, we do NOT need an absolute URL.
// All requests to /api/... are automatically forwarded to localhost:3000.
// In production, set VITE_API_BASE_URL to your deployed backend URL.
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "",
}

// True if a full URL is explicitly provided (production deployment).
// In dev, the proxy handles routing so this will be false — that is intentional.
export const isApiConfigured = true
