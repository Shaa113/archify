import { useCallback, useEffect, useState } from "react"
import { apiRequest } from "../services/apiClient"

export interface Settings {
  theme: "light" | "dark" | "system"
  compactSidebar: boolean
  defaultSimulationRps: number
  emailNotifications: boolean
  analysisNotifications: boolean
  simulationNotifications: boolean
}

// Only theme is cached in localStorage so index.html can apply it before React mounts
// (preventing a flash of the wrong theme). All account preferences live in MongoDB.
const THEME_CACHE_KEY = "archify_settings"

const defaults: Settings = {
  theme: "system",
  compactSidebar: false,
  defaultSimulationRps: 2500,
  emailNotifications: true,
  analysisNotifications: true,
  simulationNotifications: true,
}

function loadCachedTheme(): Settings["theme"] {
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    if (parsed.theme === "light" || parsed.theme === "dark" || parsed.theme === "system") {
      return parsed.theme
    }
  } catch {
    // Ignore storage parse error
  }
  return defaults.theme
}

function cacheTheme(theme: Settings["theme"]) {
  localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({ theme }))
}

export function useSettings(isAuthenticated = false) {
  const [settings, setSettingsState] = useState<Settings>(() => ({
    ...defaults,
    theme: loadCachedTheme(),
  }))
  const [syncError, setSyncError] = useState("")

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const applyTheme = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && media.matches)
      document.documentElement.classList.toggle("dark", dark)
    }
    applyTheme()
    media.addEventListener("change", applyTheme)
    return () => media.removeEventListener("change", applyTheme)
  }, [settings.theme])

  useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    apiRequest<{ preferences: Partial<Settings> }>("/api/auth/preferences")
      .then(({ preferences }) => {
        if (!active) return
        setSettingsState((current) => {
          const next = { ...current, ...preferences }
          cacheTheme(next.theme)
          return next
        })
        setSyncError("")
      })
      .catch(() => {
        if (active) setSyncError("Account preferences could not be loaded from the backend.")
      })
    return () => {
      active = false
    }
  }, [isAuthenticated])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((current) => {
      const next = { ...current, ...patch }
      if (patch.theme) cacheTheme(next.theme)
      return next
    })
    if (isAuthenticated) {
      const { compactSidebar: _compactSidebar, ...accountPreferences } = patch
      if (Object.keys(accountPreferences).length) {
        apiRequest("/api/auth/preferences", {
          method: "PATCH",
          body: JSON.stringify(accountPreferences),
        })
          .then(() => setSyncError(""))
          .catch(() => setSyncError("Failed to save preferences to your account."))
      }
    }
  }, [isAuthenticated])

  const resetSettings = useCallback(() => {
    cacheTheme(defaults.theme)
    setSettingsState(defaults)
  }, [])

  return { settings, updateSettings, resetSettings, syncError }
}
