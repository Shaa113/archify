export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "",
}

export const isApiConfigured = Boolean(env.apiBaseUrl) || import.meta.env.DEV
