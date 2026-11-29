/**
 * validation.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared form validation rules used across auth and profile forms.
 */

export function validateEmail(email: string): string {
  if (!email.trim()) return "Email is required."
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address."
  return ""
}

export function validatePassword(password: string): string {
  if (!password) return "Password is required."
  if (password.length < 8) return "Password must be at least 8 characters."
  if (!/[A-Z]/.test(password)) return "Include at least one uppercase letter."
  if (!/[0-9]/.test(password)) return "Include at least one number."
  return ""
}

export function validateName(name: string): string {
  if (!name.trim()) return "Name is required."
  if (name.trim().length < 2) return "Name must be at least 2 characters."
  return ""
}

export function validateConfirmPassword(password: string, confirm: string): string {
  if (!confirm) return "Please confirm your password."
  if (password !== confirm) return "Passwords do not match."
  return ""
}

export function passwordStrength(password: string): "weak" | "fair" | "strong" {
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  if (score <= 2) return "weak"
  if (score <= 3) return "fair"
  return "strong"
}
