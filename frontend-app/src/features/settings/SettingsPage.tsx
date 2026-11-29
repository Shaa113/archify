import { useState } from "react"
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Save,
  Settings,
  Shield,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react"
import { Badge, Button, Card, Input, PageHeader, Select } from "../../components/ui"
import { useAuth } from "../../hooks/useAuth"
import type { Settings as UserSettings } from "../../hooks/useSettings"
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
} from "../../utils/validation"

// ─── Settings Page ────────────────────────────────────────────────────────────

export function SettingsPage({
  settings,
  updateSettings,
  syncError,
}: {
  settings: UserSettings
  updateSettings: (patch: Partial<UserSettings>) => void
  syncError: string
}) {
  const [activeTab, setActiveTab] = useState<"profile" | "account" | "notifications" | "security">("profile")

  const tabs = [
    { id: "profile" as const, label: "Profile", icon: User },
    { id: "account" as const, label: "Account", icon: Settings },
    { id: "notifications" as const, label: "Notifications", icon: Bell },
    { id: "security" as const, label: "Security", icon: Shield },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage your profile, account preferences, and security settings."
      />
      <div className="settings-layout">
        <nav className="settings-nav card">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`settings-nav-item ${activeTab === id ? "active" : ""}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        <div className="settings-content">
          {activeTab === "profile" && <ProfileSection />}
          {activeTab === "account" && <AccountSection settings={settings} updateSettings={updateSettings} syncError={syncError} />}
          {activeTab === "notifications" && <NotificationsSection settings={settings} updateSettings={updateSettings} syncError={syncError} />}
          {activeTab === "security" && <SecuritySection />}
        </div>
      </div>
    </div>
  )
}

// ─── Profile section ──────────────────────────────────────────────────────────

function ProfileSection() {
  const { user, updateProfile, isLoading, error, clearError } = useAuth()
  const [name, setName] = useState(user?.name ?? "")
  const [email, setEmail] = useState(user?.email ?? "")
  const [nameError, setNameError] = useState("")
  const [emailError, setEmailError] = useState("")
  const [saved, setSaved] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    clearError()
    setSaved(false)
    const ne = validateName(name)
    const ee = validateEmail(email)
    setNameError(ne)
    setEmailError(ee)
    if (ne || ee) return
    try {
      await updateProfile({ name: name.trim(), email })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      // error shown from store
    }
  }

  const initials = user?.avatarInitials ?? "?"

  return (
    <Card>
      <div className="section-heading">
        <div>
          <h2>Profile information</h2>
          <p>Update your name and email address</p>
        </div>
      </div>
      <div className="profile-editor">
        <div className="profile-avatar-row">
          <span className="profile-avatar">{initials}</span>
          <div>
            <strong>{user?.name}</strong>
            <p className="profile-meta">{user?.email}</p>
            <p className="profile-meta">Member since {user ? new Date(user.createdAt).toLocaleDateString() : "—"}</p>
          </div>
        </div>

        {error && (
          <div className="settings-alert settings-alert-error">
            <AlertTriangle size={14} />
            {error}
          </div>
        )}
        {saved && (
          <div className="settings-alert settings-alert-success">
            <CheckCircle2 size={14} />
            Profile saved successfully.
          </div>
        )}

        <form onSubmit={handleSave} noValidate>
          <Input
            label="Full name"
            type="text"
            value={name}
            error={submitted ? nameError : ""}
            onChange={(e) => {
              setName(e.target.value)
              if (submitted) setNameError(validateName(e.target.value))
            }}
          />
          <Input
            label="Email address"
            type="email"
            value={email}
            error={submitted ? emailError : ""}
            onChange={(e) => {
              setEmail(e.target.value)
              if (submitted) setEmailError(validateEmail(e.target.value))
            }}
          />
          <div className="settings-actions">
            <Button type="submit" disabled={isLoading}>
              <Save size={15} />
              {isLoading ? "Saving…" : "Save changes"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setName(user?.name ?? "")
                setEmail(user?.email ?? "")
                setNameError("")
                setEmailError("")
                setSubmitted(false)
                clearError()
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </Card>
  )
}

// ─── Account section ──────────────────────────────────────────────────────────

function AccountSection({
  settings,
  updateSettings,
  syncError,
}: {
  settings: UserSettings
  updateSettings: (patch: Partial<UserSettings>) => void
  syncError: string
}) {
  const { logout } = useAuth()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  return (
    <div className="settings-stack">
      {syncError && <p role="status" className="settings-alert settings-alert-error">{syncError}</p>}
      <Card>
        <div className="section-heading">
          <div>
            <h2>Appearance</h2>
            <p>Choose your preferred interface theme</p>
          </div>
        </div>
        <div className="theme-options">
          {(["light", "dark", "system"] as const).map((t) => (
            <button
              key={t}
              className={`theme-option ${settings.theme === t ? "active" : ""}`}
              onClick={() => updateSettings({ theme: t })}
            >
              {t === "light" ? <Sun size={18} /> : t === "dark" ? <Moon size={18} /> : <Settings size={18} />}
              <span>{t.charAt(0).toUpperCase() + t.slice(1)}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <div className="section-heading">
          <div>
            <h2>Simulation defaults</h2>
            <p>Pre-fill the simulation configuration form</p>
          </div>
        </div>
        <div className="settings-form">
          <Input
            label="Default requests per second"
            type="number"
            value={settings.defaultSimulationRps}
            onChange={(e) =>
              updateSettings({ defaultSimulationRps: Number(e.target.value) })
            }
          />
        </div>
      </Card>

      <Card>
        <div className="section-heading">
          <div>
            <h2>Session</h2>
            <p>Sign out of your Archify workspace</p>
          </div>
        </div>
        <div className="settings-form">
          <Button variant="secondary" onClick={logout}>
            Sign out
          </Button>
        </div>
      </Card>

      <Card className="settings-danger-card">
        <div className="section-heading">
          <div>
            <h2>Danger zone</h2>
            <p>Irreversible account actions</p>
          </div>
          <Badge tone="red">Destructive</Badge>
        </div>
        <div className="settings-form">
          <p className="settings-danger-note">
            Deleting your account permanently removes all your data, architectures, and settings.
            This action cannot be undone.
          </p>
          <Button variant="danger" onClick={() => setShowDeleteConfirm(true)}>
            <Trash2 size={15} />
            Delete my account
          </Button>
        </div>
      </Card>

      {showDeleteConfirm && (
        <DeleteAccountModal onClose={() => setShowDeleteConfirm(false)} />
      )}
    </div>
  )
}

// ─── Notifications section ────────────────────────────────────────────────────

function NotificationsSection({
  settings,
  updateSettings,
  syncError,
}: {
  settings: UserSettings
  updateSettings: (patch: Partial<UserSettings>) => void
  syncError: string
}) {
  return (
    <Card>
      <div className="section-heading">
        <div>
          <h2>Notification preferences</h2>
          <p>Control when Archify notifies you</p>
        </div>
        <Badge tone={syncError ? "amber" : "green"}>{syncError ? "Sync issue" : "Account synced"}</Badge>
      </div>
      <div className="settings-form">
        {(
          [
            ["emailNotifications", "Email notifications", "Receive a summary of weekly activity"] ,
            ["analysisNotifications", "Analysis complete", "Notify when an architecture analysis finishes"],
            ["simulationNotifications", "Simulation complete", "Notify when a simulation run completes"],
          ] as [keyof typeof settings, string, string][]
        ).map(([key, label, description]) => (
          <label key={key} className="toggle-row">
            <div>
              <strong>{label}</strong>
              <p>{description}</p>
            </div>
            <button
              type="button"
              className={`toggle ${settings[key] ? "toggle-on" : ""}`}
              role="switch"
              aria-label={label}
              aria-checked={Boolean(settings[key])}
              onClick={() => updateSettings({ [key]: !settings[key] })}
            >
              <span className="toggle-thumb" />
            </button>
          </label>
        ))}
        <p className="settings-note">Preferences are stored on your account. Email delivery is not configured.</p>
      </div>
    </Card>
  )
}

// ─── Security section ─────────────────────────────────────────────────────────

function SecuritySection() {
  const { changePassword, isLoading, error, clearError } = useAuth()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNext, setShowNext] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({ current: "", next: "", confirm: "" })

  function validate() {
    const errors = {
      current: current ? "" : "Current password is required.",
      next: validatePassword(next),
      confirm: validateConfirmPassword(next, confirm),
    }
    setFieldErrors(errors)
    return Object.values(errors).every((e) => !e)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    clearError()
    setSaved(false)
    if (!validate()) return
    try {
      await changePassword(current, next)
      setSaved(true)
      setCurrent("")
      setNext("")
      setConfirm("")
      setSubmitted(false)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      // error from store
    }
  }

  return (
    <Card>
      <div className="section-heading">
        <div>
          <h2>Change password</h2>
          <p>Update your password to keep your account secure</p>
        </div>
      </div>
      <div className="settings-form">
        {error && (
          <div className="settings-alert settings-alert-error">
            <AlertTriangle size={14} />
            {error}
          </div>
        )}
        {saved && (
          <div className="settings-alert settings-alert-success">
            <CheckCircle2 size={14} />
            Password changed successfully.
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <span className="field-label"><Lock size={12} />Current password</span>
            <div className="auth-input-row">
              <input
                type={showCurrent ? "text" : "password"}
                className={`input ${submitted && fieldErrors.current ? "input-error" : ""}`}
                value={current}
                autoComplete="current-password"
                onChange={(e) => {
                  setCurrent(e.target.value)
                  if (submitted) setFieldErrors((f) => ({ ...f, current: e.target.value ? "" : "Required." }))
                }}
              />
              <button type="button" className="auth-eye-btn" onClick={() => setShowCurrent((v) => !v)}>
                {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {submitted && fieldErrors.current && <span className="field-error">{fieldErrors.current}</span>}
          </div>
          <div className="field">
            <span className="field-label"><Lock size={12} />New password</span>
            <div className="auth-input-row">
              <input
                type={showNext ? "text" : "password"}
                className={`input ${submitted && fieldErrors.next ? "input-error" : ""}`}
                value={next}
                autoComplete="new-password"
                onChange={(e) => {
                  setNext(e.target.value)
                  if (submitted) setFieldErrors((f) => ({ ...f, next: validatePassword(e.target.value) }))
                }}
              />
              <button type="button" className="auth-eye-btn" onClick={() => setShowNext((v) => !v)}>
                {showNext ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {submitted && fieldErrors.next && <span className="field-error">{fieldErrors.next}</span>}
          </div>
          <Input
            label="Confirm new password"
            type="password"
            value={confirm}
            error={submitted ? fieldErrors.confirm : ""}
            onChange={(e) => {
              setConfirm(e.target.value)
              if (submitted) setFieldErrors((f) => ({ ...f, confirm: validateConfirmPassword(next, e.target.value) }))
            }}
          />
          <div className="settings-actions">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Saving…" : "Change password"}
            </Button>
          </div>
        </form>
      </div>
    </Card>
  )
}

// ─── Delete account modal ─────────────────────────────────────────────────────

function DeleteAccountModal({ onClose }: { onClose: () => void }) {
  const { deleteAccount, isLoading, error, clearError } = useAuth()
  const [password, setPassword] = useState("")
  const [confirmed, setConfirmed] = useState(false)

  async function handleDelete() {
    clearError()
    try {
      await deleteAccount(password)
    } catch {
      // error shown from store
    }
  }

  return (
    <>
      <button className="drawer-backdrop" aria-label="Close" onClick={onClose} />
      <div className="delete-modal" role="dialog" aria-modal="true" aria-label="Delete account">
        <div className="delete-modal-header">
          <h2>Delete account</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="delete-modal-body">
          <div className="settings-alert settings-alert-error">
            <AlertTriangle size={14} />
            This action is permanent and cannot be undone.
          </div>
          <p>All your architectures, simulation history, and account data will be permanently deleted.</p>
          <Input
            label="Enter your password to confirm"
            type="password"
            value={password}
            error={error ?? ""}
            onChange={(e) => setPassword(e.target.value)}
          />
          <label className="toggle-row" style={{ marginTop: "12px" }}>
            <span>I understand this action is irreversible</span>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
          </label>
        </div>
        <div className="delete-modal-footer">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            disabled={!confirmed || !password || isLoading}
            onClick={handleDelete}
          >
            {isLoading ? "Deleting…" : "Delete my account"}
          </Button>
        </div>
      </div>
    </>
  )
}

export { Select }
