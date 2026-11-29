/**
 * authStore.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Auth state backed by the API, with the session persisted in localStorage.
 */

import { apiRequest } from "../services/apiClient"
import { clearAuthToken, getAuthToken, setAuthToken } from "../services/authToken"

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
  token: string
  user: ApiUser
}

interface ProfileResponse {
  user: ApiUser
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
  const initialUser = loadUser()
  if (!getAuthToken()) clearUser()

  let state: AuthState = {
    user: getAuthToken() ? initialUser : null,
    isAuthenticated: Boolean(getAuthToken() && initialUser),
    isLoading: false,
    error: null,
  }

  const listeners = new Set<Listener>()

  function notify() {
    listeners.forEach((fn) => fn(state))
  }

  function setState(patch: Partial<AuthState>) {
    state = { ...state, ...patch }
    notify()
  }

  return {
    getState: () => state,

    subscribe(fn: Listener) {
      listeners.add(fn)
      return () => listeners.delete(fn)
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
        setAuthToken(response.token)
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
        setAuthToken(response.token)
        const user = toUser(response.user)
        persistUser(user)
        setState({ user, isAuthenticated: true, isLoading: false, error: null })
      } catch (error) {
        setState({ isLoading: false, error: errorMessage(error) })
        throw error
      }
    },

    // ── Logout ─────────────────────────────────────────────────────────────
    logout() {
      clearUser()
      clearAuthToken()
      setState({ user: null, isAuthenticated: false, error: null })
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
        clearAuthToken()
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
}

export const authStore = createAuthStore()
