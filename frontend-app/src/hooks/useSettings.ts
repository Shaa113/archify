/**
 * useSettings.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Manages client-side UI preferences persisted in localStorage.
 * Settings that need to follow the user across devices should be persisted
 * on the backend (Phase 4) once the API is integrated.
 */

import { useCallback, useEffect, useState } from "react"

export interface Settings {
  theme: "light" | "dark" | "system"
  compactSidebar: boolean
  defaultSimulationRps: number
  emailNotifications: boolean
  analysisNotifications: boolean
  simulationNotifications: boolean
}

const SETTINGS_KEY = "archify_settings"

const defaults: Settings = {
  theme: "light",
  compactSidebar: false,
  defaultSimulationRps: 2500,
  emailNotifications: true,
  analysisNotifications: true,
  simulationNotifications: true,
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Settings>) } : defaults
  } catch {
    return defaults
  }
}

function saveSettings(s: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
}

export function useSettings() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings)

  // Apply theme whenever it changes
  useEffect(() => {
    const root = document.documentElement
    if (settings.theme === "dark") {
      root.classList.add("dark")
    } else if (settings.theme === "light") {
      root.classList.remove("dark")
    } else {
      // system
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
      prefersDark ? root.classList.add("dark") : root.classList.remove("dark")
    }
  }, [settings.theme])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((current) => {
      const next = { ...current, ...patch }
      saveSettings(next)
      return next
    })
  }, [])

  const resetSettings = useCallback(() => {
    saveSettings(defaults)
    setSettingsState(defaults)
  }, [])

  return { settings, updateSettings, resetSettings }
}
