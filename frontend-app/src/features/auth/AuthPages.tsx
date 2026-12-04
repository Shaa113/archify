import { useState } from "react"
import { Eye, EyeOff, Lock, Mail, Moon, Sun, User } from "lucide-react"
import { Button, Input } from "../../components/ui"
import logoUrl from "../../assets/logo.jpg"
import { useAuth } from "../../hooks/useAuth"
import {
  passwordStrength,
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
} from "../../utils/validation"

export function LoginPage({ onNavigateToSignup, theme, onToggleTheme }: {
  onNavigateToSignup: () => void
  theme: "light" | "dark" | "system"
  onToggleTheme: () => void
}) {
  const { login, isLoading, error, clearError } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" })
  const [submitted, setSubmitted] = useState(false)

  function validate() {
    const errors = {
      email: validateEmail(email),
      password: password ? "" : "Password is required.",
    }
    setFieldErrors(errors)
    return !errors.email && !errors.password
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    clearError()
    if (!validate()) return
    try {
      await login(email, password)
    } catch {
      // error is set in authStore
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <button
          type="button"
          className="auth-theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="auth-brand">
          <span className="brand-mark">
            <img src={logoUrl} alt="Archify" className="brand-mark-img" />
          </span>
          <strong>Archify</strong>
        </div>
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to your architecture workspace.</p>

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label className="field-label" htmlFor="login-email">
              <Mail size={13} />
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              className={`input ${submitted && fieldErrors.email ? "input-error" : ""}`}
              placeholder="you@company.com"
              value={email}
              autoComplete="email"
              onChange={(e) => {
                setEmail(e.target.value)
                if (submitted) setFieldErrors((f) => ({ ...f, email: validateEmail(e.target.value) }))
              }}
            />
            {submitted && fieldErrors.email && (
              <span className="field-error">{fieldErrors.email}</span>
            )}
          </div>

          <div className="auth-field">
            <label className="field-label" htmlFor="login-password">
              <Lock size={13} />
              Password
            </label>
            <div className="auth-input-row">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                className={`input ${submitted && fieldErrors.password ? "input-error" : ""}`}
                placeholder="Your password"
                value={password}
                autoComplete="current-password"
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (submitted) setFieldErrors((f) => ({ ...f, password: e.target.value ? "" : "Password is required." }))
                }}
              />
              <button
                type="button"
                className="auth-eye-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {submitted && fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          <Button type="submit" className="auth-submit" disabled={isLoading}>
            {isLoading ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="auth-switch">
          Don&apos;t have an account?{" "}
          <button className="auth-link" onClick={onNavigateToSignup}>
            Create one
          </button>
        </p>
      </div>
    </div>
  )
}

export function SignupPage({ onNavigateToLogin, theme, onToggleTheme }: {
  onNavigateToLogin: () => void
  theme: "light" | "dark" | "system"
  onToggleTheme: () => void
}) {
  const { signUp, isLoading, error, clearError } = useAuth()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({ name: "", email: "", password: "", confirm: "" })

  const strength = password ? passwordStrength(password) : null

  function validate() {
    const errors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: validateConfirmPassword(password, confirm),
    }
    setFieldErrors(errors)
    return Object.values(errors).every((e) => !e)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    clearError()
    if (!validate()) return
    try {
      await signUp(name.trim(), email, password)
    } catch {
      // error handled by store
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <button
          type="button"
          className="auth-theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="auth-brand">
          <span className="brand-mark">
            <img src={logoUrl} alt="Archify" className="brand-mark-img" />
          </span>
          <strong>Archify</strong>
        </div>
        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Start designing production-ready architectures.</p>

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label className="field-label" htmlFor="signup-name">
              <User size={13} />
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              className={`input ${submitted && fieldErrors.name ? "input-error" : ""}`}
              placeholder="Alex Morgan"
              value={name}
              autoComplete="name"
              onChange={(e) => {
                setName(e.target.value)
                if (submitted) setFieldErrors((f) => ({ ...f, name: validateName(e.target.value) }))
              }}
            />
            {submitted && fieldErrors.name && (
              <span className="field-error">{fieldErrors.name}</span>
            )}
          </div>

          <div className="auth-field">
            <label className="field-label" htmlFor="signup-email">
              <Mail size={13} />
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              className={`input ${submitted && fieldErrors.email ? "input-error" : ""}`}
              placeholder="you@company.com"
              value={email}
              autoComplete="email"
              onChange={(e) => {
                setEmail(e.target.value)
                if (submitted) setFieldErrors((f) => ({ ...f, email: validateEmail(e.target.value) }))
              }}
            />
            {submitted && fieldErrors.email && (
              <span className="field-error">{fieldErrors.email}</span>
            )}
          </div>

          <div className="auth-field">
            <label className="field-label" htmlFor="signup-password">
              <Lock size={13} />
              Password
            </label>
            <div className="auth-input-row">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                className={`input ${submitted && fieldErrors.password ? "input-error" : ""}`}
                placeholder="At least 8 characters"
                value={password}
                autoComplete="new-password"
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (submitted) setFieldErrors((f) => ({ ...f, password: validatePassword(e.target.value) }))
                }}
              />
              <button
                type="button"
                className="auth-eye-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {strength && (
              <div className="password-strength">
                <div className={`strength-bar strength-${strength}`} />
                <span className={`strength-label strength-label-${strength}`}>
                  {strength.charAt(0).toUpperCase() + strength.slice(1)} password
                </span>
              </div>
            )}
            {submitted && fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          <div className="auth-field">
            <label className="field-label" htmlFor="signup-confirm">
              <Lock size={13} />
              Confirm password
            </label>
            <div className="auth-input-row">
              <input
                id="signup-confirm"
                type={showConfirm ? "text" : "password"}
                className={`input ${submitted && fieldErrors.confirm ? "input-error" : ""}`}
                placeholder="Repeat your password"
                value={confirm}
                autoComplete="new-password"
                onChange={(e) => {
                  setConfirm(e.target.value)
                  if (submitted) setFieldErrors((f) => ({ ...f, confirm: validateConfirmPassword(password, e.target.value) }))
                }}
              />
              <button
                type="button"
                className="auth-eye-btn"
                aria-label={showConfirm ? "Hide password" : "Show password"}
                onClick={() => setShowConfirm((v) => !v)}
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {submitted && fieldErrors.confirm && (
              <span className="field-error">{fieldErrors.confirm}</span>
            )}
          </div>

          <Button type="submit" className="auth-submit" disabled={isLoading}>
            {isLoading ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <p className="auth-switch">
          Already have an account?{" "}
          <button className="auth-link" onClick={onNavigateToLogin}>
            Sign in
          </button>
        </p>
      </div>
    </div>
  )
}
