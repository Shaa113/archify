import type { ReactNode } from "react"
import {
  Bell,
  Boxes,
  ChevronsUpDown,
  CircleGauge,
  FileCheck2,
  Route,
  LayoutDashboard,
  Library,
  Menu,
  LogOut,
  ScanSearch,
  Search,
  Settings,
  Sparkles,
  Workflow,
} from "lucide-react"
import type { Page } from "../../App"
import { IconButton } from "../ui"
import { useAuth } from "../../hooks/useAuth"

const nav: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "architectures", label: "My Architectures", icon: Boxes },
  { id: "studio", label: "Architecture Studio", icon: Workflow },
  { id: "templates", label: "Templates", icon: Library },
  { id: "api-gateway", label: "API Gateway", icon: Route },
  { id: "validation", label: "Validation", icon: FileCheck2 },
  { id: "analyzer", label: "Analyzer", icon: ScanSearch },
  { id: "simulations", label: "Simulations", icon: CircleGauge },
]

export function AppShell({
  page,
  onNavigate,
  children,
}: {
  page: Page
  onNavigate: (page: Page) => void
  children: ReactNode
}) {
  const { user, logout } = useAuth()
  const label = nav.find((item) => item.id === page)?.label || "Settings"
  const initials = user?.avatarInitials ?? "?"
  const displayName = user?.name ?? "User"
  const displayEmail = user?.email ?? ""

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Sparkles size={19} />
          </span>
          <strong>Archify</strong>
        </div>
        <button className="workspace-button">
          <span className="workspace-avatar">{initials.charAt(0)}</span>
          <span>
            <small>Workspace</small>{displayName.split(" ")[0]}&apos;s workspace
          </span>
          <ChevronsUpDown size={15} />
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <p className="nav-label">Workspace</p>
          {nav.map(({ id, label: itemLabel, icon: Icon }) => (
            <button
              key={id}
              className={page === id ? "nav-item active" : "nav-item"}
              onClick={() => onNavigate(id)}
            >
              <Icon size={18} />
              <span>{itemLabel}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => onNavigate("settings")}>
            <Settings size={18} />
            <span>Settings</span>
          </button>
          <div className="upgrade-card">
            <Sparkles size={18} />
            <strong>Build with confidence</strong>
            <p>Validate ideas before you ship.</p>
          </div>
          <div className="profile-row">
            <span className="avatar">AM</span>
            <span className="avatar">{initials}</span>
            <span>
              <strong>Alex Morgan</strong>
              <small>alex@novalabs.dev</small>
              <strong>{displayName}</strong>
              <small>{displayEmail}</small>
            </span>
            <Menu size={16} />
            <button
              className="icon-btn"
              aria-label="Sign out"
              title="Sign out"
              onClick={logout}
              style={{ border: 0, marginLeft: "auto" }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Nova Labs</span>
            <span>{displayName.split(" ")[0]}&apos;s workspace</span>
            <b>/</b>
            <strong>{label}</strong>
          </div>
          <div className="topbar-actions">
            <label className="search-box">
              <Search size={16} />
              <input placeholder="Search anything…" />
              <kbd>⌘ K</kbd>
            </label>
            <IconButton label="Notifications">
              <Bell size={18} />
              <span className="notification-dot" />
            </IconButton>
            <span className="avatar small">AM</span>
            <button
              className="avatar small"
              title={displayName}
              aria-label="Go to settings"
              onClick={() => onNavigate("settings")}
              style={{ border: 0, cursor: "pointer" }}
            >
              {initials}
            </button>
          </div>
        </header>
        <main
          className={
            page === "studio" ? "page-content studio-page" : "page-content"
          }
        >
          {children}
        </main>
      </div>
    </div>
  )
}
