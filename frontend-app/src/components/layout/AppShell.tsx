import { useEffect, useState, type ReactNode } from "react"
import {
  Boxes,
  CircleGauge,
  FileCheck2,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Moon,
  Route,
  ScanSearch,
  Settings,
  Sun,
  Workflow,
  X,
} from "lucide-react"
import type { Page } from "../../App"
import { IconButton } from "../ui"
import logoUrl from "../../assets/logo.jpg"
import { useAuth } from "../../hooks/useAuth"

interface NavItem {
  id: Page
  label: string
  icon: typeof LayoutDashboard
}

const navSections: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    section: "Build",
    items: [
      { id: "studio", label: "Architecture Studio", icon: Workflow },
      { id: "architectures", label: "My Architectures", icon: Boxes },
      { id: "templates", label: "Templates", icon: Library },
    ],
  },
  {
    section: "Analyze",
    items: [
      { id: "validation", label: "Validation", icon: FileCheck2 },
      { id: "analyzer", label: "Analyzer", icon: ScanSearch },
      { id: "simulations", label: "Simulations", icon: CircleGauge },
    ],
  },
  {
    section: "Platform",
    items: [{ id: "api-gateway", label: "API Gateway", icon: Route }],
  },
]

const allNavItems = navSections.flatMap((group) => group.items)

export function AppShell({
  page,
  onNavigate,
  children,
  theme,
  onToggleTheme,
}: {
  page: Page
  onNavigate: (page: Page) => void
  children: ReactNode
  theme: "light" | "dark" | "system"
  onToggleTheme: () => void
}) {
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [page])

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [mobileOpen])

  const label = allNavItems.find((item) => item.id === page)?.label || "Settings"
  const initials = user?.avatarInitials ?? "?"
  const displayName = user?.name ?? "User"
  const displayEmail = user?.email ?? ""

  return (
    <div className="app-shell">
      <button
        type="button"
        className={`sidebar-backdrop ${mobileOpen ? "open" : ""}`}
        aria-label="Close navigation menu"
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${mobileOpen ? "open" : ""}`} aria-label="Sidebar">
        <div className="brand">
          <span className="brand-mark">
            <img src={logoUrl} alt="Archify" className="brand-mark-img" />
          </span>
          <strong>Archify</strong>
        </div>

        <nav className="main-nav" aria-label="Main navigation">
          {navSections.map((group) => (
            <div className="nav-section" key={group.section}>
              <p className="nav-label">{group.section}</p>
              {group.items.map(({ id, label: itemLabel, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  title={itemLabel}
                  className={page === id ? "nav-item active" : "nav-item"}
                  onClick={() => onNavigate(id)}
                >
                  <Icon size={18} strokeWidth={1.5} />
                  <span>{itemLabel}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            title="Settings"
            className={page === "settings" ? "nav-item active" : "nav-item"}
            onClick={() => onNavigate("settings")}
          >
            <Settings size={18} strokeWidth={1.5} />
            <span>Settings</span>
          </button>

          <div className="profile-row">
            <span className="avatar">{initials}</span>
            <span>
              <strong>{displayName}</strong>
              <small>{displayEmail}</small>
            </span>
            <IconButton label="Sign out" onClick={logout}>
              <LogOut size={16} strokeWidth={1.5} />
            </IconButton>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <IconButton
              label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              className="mobile-menu-btn"
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
            </IconButton>
            <div className="breadcrumbs">
              <span>Archify</span>
              <b>/</b>
              <strong>{label}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <IconButton
              label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? (
                <Sun size={18} strokeWidth={1.5} />
              ) : (
                <Moon size={18} strokeWidth={1.5} />
              )}
            </IconButton>
            <button
              type="button"
              className="avatar small"
              title={displayName}
              aria-label="Go to settings"
              onClick={() => onNavigate("settings")}
            >
              {initials}
            </button>
          </div>
        </header>

        <main className={page === "studio" ? "page-content studio-page" : "page-content"}>
          {children}
        </main>
      </div>
    </div>
  )
}
