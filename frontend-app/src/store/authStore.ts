/**
 * authStore.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Auth state backed by the API. The session itself is an HttpOnly cookie.
 */

import { apiRequest, ApiError, setUnauthorizedHandler } from "../services/apiClient"

export interface User {
  id: string
  name: string
  email: string
  avatarInitials: string
  createdAt: string
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
}

// ─── Persistence helpers ─────────────────────────────────────────────────────

const STORAGE_KEY = "archify_auth_user"
const LEGACY_ACCOUNTS_KEY = "archify_accounts"
const LEGACY_TOKEN_KEY = "archify_auth_token"

function persistUser(user: User) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
}

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

function clearUser() {
  localStorage.removeItem(STORAGE_KEY)
}

interface ApiUser {
  id: string
  name: string
  email: string
  createdAt: string
}

interface AuthResponse {
  status?: string
  user: ApiUser
}

interface ProfileResponse {
  user: ApiUser
}

interface SessionResponse {
  authenticated: boolean
  user?: ApiUser
}

function toUser(user: ApiUser): User {
  return {
    ...user,
    avatarInitials: user.name
      .split(" ")
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? "")
      .join(""),
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed."
}

// ─── Auth store factory ───────────────────────────────────────────────────────

type Listener = (state: AuthState) => void

function createAuthStore() {
  localStorage.removeItem(LEGACY_ACCOUNTS_KEY)
  localStorage.removeItem(LEGACY_TOKEN_KEY)
  const initialUser = loadUser()

  let state: AuthState = {
    user: initialUser,
    isAuthenticated: Boolean(initialUser),
    isLoading: true,
    error: null,
  }

  let initPromise: Promise<void> | null = null
  const listeners = new Set<Listener>()

  function notify() {
    listeners.forEach((fn) => fn(state))
  }

  function setState(patch: Partial<AuthState>) {
    state = { ...state, ...patch }
    notify()
  }

  setUnauthorizedHandler(() => {
    if (!state.isAuthenticated && !state.user) return
    clearUser()
    setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: "Your session expired. Please sign in again.",
    })
  })

  const store = {
    getState: () => state,

    subscribe(fn: Listener) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },

    async initialize(): Promise<void> {
      if (initPromise) return initPromise
      initPromise = (async () => {
        try {
          const response = await apiRequest<SessionResponse>("/api/auth/session")
          if (!response.authenticated || !response.user) {
            clearUser()
            setState({ user: null, isAuthenticated: false, isLoading: false, error: null })
            return
          }
          const user = toUser(response.user)
          persistUser(user)
          setState({ user, isAuthenticated: true, isLoading: false, error: null })
        } catch (error) {
          // If backend is unreachable (no HTTP status), keep current hinted state.
          if (error instanceof ApiError && error.status === undefined) {
            setState({ isLoading: false })
            return
          }
          clearUser()
          setState({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: error instanceof ApiError && (error.status === 401 || error.status === 404)
              ? null
              : errorMessage(error),
          })
        }
      })()
      return initPromise
    },

    restoreSession(): Promise<void> {
      return store.initialize()
    },

    // ── Sign up ────────────────────────────────────────────────────────────
    async signUp(
      name: string,
      email: string,
      password: string,
    ): Promise<void> {
      setState({ isLoading: true, error: null })
      try {
        const response = await apiRequest<AuthResponse>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        })
        const user = toUser(response.user)
        persistUser(user)
        setState({ user, isAuthenticated: true, isLoading: false, error: null })
      } catch (error) {
        setState({ isLoading: false, error: errorMessage(error) })
        throw error
      }
    },

    // ── Login ──────────────────────────────────────────────────────────────
    async login(email: string, password: string): Promise<void> {
      setState({ isLoading: true, error: null })
      try {
        const response = await apiRequest<AuthResponse>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        })
        const user = toUser(response.user)
        persistUser(user)
        setState({ user, isAuthenticated: true, isLoading: false, error: null })
      } catch (error) {
        setState({ isLoading: false, error: errorMessage(error) })
        throw error
      }
    },

    // ── Logout ─────────────────────────────────────────────────────────────
    async logout(): Promise<void> {
      try {
        await apiRequest("/api/auth/logout", { method: "POST" })
      } catch {
        // Clear local account state even if the server is unreachable.
      }
      clearUser()
      setState({ user: null, isAuthenticated: false, isLoading: false, error: null })
    },

    // ── Update profile ─────────────────────────────────────────────────────
    async updateProfile(patch: { name?: string; email?: string }): Promise<void> {
      setState({ isLoading: true, error: null })
      try {
        const response = await apiRequest<ProfileResponse>("/api/auth/me", {
          method: "PATCH",
          body: JSON.stringify(patch),
        })
        const user = toUser(response.user)
        persistUser(user)
        setState({ user, isLoading: false, error: null })
      } catch (error) {
        setState({ isLoading: false, error: errorMessage(error) })
        throw error
      }
    },

    // ── Change password ────────────────────────────────────────────────────
    async changePassword(
      currentPassword: string,
      newPassword: string,
    ): Promise<void> {
      setState({ isLoading: true, error: null })
      try {
        await apiRequest("/api/auth/password", {
          method: "PATCH",
          body: JSON.stringify({ currentPassword, newPassword }),
        })
        setState({ isLoading: false, error: null })
      } catch (error) {
        setState({ isLoading: false, error: errorMessage(error) })
        throw error
      }
    },

    // ── Delete account ─────────────────────────────────────────────────────
    async deleteAccount(password: string): Promise<void> {
      setState({ isLoading: true, error: null })
      try {
        await apiRequest("/api/auth/account", {
          method: "DELETE",
          body: JSON.stringify({ password }),
        })
        clearUser()
        setState({ user: null, isAuthenticated: false, isLoading: false, error: null })
      } catch (error) {
        setState({ isLoading: false, error: errorMessage(error) })
        throw error
      }
    },

    clearError() {
      setState({ error: null })
    },
  }

  void store.initialize()
  return store
}

export const authStore = createAuthStore()
