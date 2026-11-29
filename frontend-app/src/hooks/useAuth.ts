/**
 * useAuth.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * React hook that subscribes to authStore and exposes a stable API surface.
 * Components should use this hook rather than importing authStore directly.
 */

import { useEffect, useState } from "react"
import { authStore, type AuthState } from "../store/authStore"

export function useAuth() {
  const [state, setState] = useState<AuthState>(authStore.getState)

  useEffect(() => {
    // Subscribe and sync on mount; unsubscribe on unmount.
    const unsubscribe = authStore.subscribe(setState)
    return () => { unsubscribe() }
  }, [])

  return {
    ...state,
    signUp: authStore.signUp.bind(authStore),
    login: authStore.login.bind(authStore),
    logout: authStore.logout.bind(authStore),
    updateProfile: authStore.updateProfile.bind(authStore),
    changePassword: authStore.changePassword.bind(authStore),
    deleteAccount: authStore.deleteAccount.bind(authStore),
    restoreSession: authStore.restoreSession,
    clearError: authStore.clearError.bind(authStore),
  }
}
