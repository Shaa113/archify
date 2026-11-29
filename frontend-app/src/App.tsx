import { useState } from "react"
import { AppShell } from "./components/layout/AppShell"
import { Dashboard } from "./features/dashboard/Dashboard"
import { ArchitectureStudio } from "./features/architectures/ArchitectureStudio"
import { ApiGateway } from "./features/api-gateway/ApiGateway"
import { Validation } from "./features/validation/Validation"
import { Simulations } from "./features/simulations/Simulations"
import { PlaceholderPage } from "./features/dashboard/PlaceholderPage"
import { AnalyzerPage } from "./features/analyzer/AnalyzerPage"
import { LoginPage, SignupPage } from "./features/auth/AuthPages"
import { SettingsPage } from "./features/settings/SettingsPage"
import { useAuth } from "./hooks/useAuth"
import type { AnalyzerFinding } from "./features/analyzer/types"

export type Page =
  | "dashboard"
  | "architectures"
  | "studio"
  | "templates"
  | "api-gateway"
  | "validation"
  | "analyzer"
  | "simulations"
  | "settings"

type AuthView = "login" | "signup"

export default function App() {
  const { isAuthenticated } = useAuth()
  const [page, setPage] = useState<Page>("dashboard")
  const [studioFinding, setStudioFinding] = useState<AnalyzerFinding | null>(
    null,
  )
  const [authView, setAuthView] = useState<AuthView>("login")

  // ── Authentication gate ────────────────────────────────────────────────────
  if (!isAuthenticated) {
    return authView === "login" ? (
      <LoginPage onNavigateToSignup={() => setAuthView("signup")} />
    ) : (
      <SignupPage onNavigateToLogin={() => setAuthView("login")} />
    )
  }

  function openFindingInStudio(finding: AnalyzerFinding) {
    setStudioFinding(finding)
    setPage("studio")
  }

  const content = {
    dashboard: <Dashboard onNavigate={setPage} />,
    architectures: (
      <PlaceholderPage
        title="My Architectures"
        description="Your saved system designs, organized in one place."
        action="New architecture"
        onAction={() => setPage("studio")}
      />
    ),
    studio: (
      <ArchitectureStudio
        onNavigate={setPage}
        analysisFinding={studioFinding}
        onClearFinding={() => setStudioFinding(null)}
      />
    ),
    templates: (
      <PlaceholderPage
        title="Architecture templates"
        description="Start from proven patterns, then adapt every component."
        action="Open URL shortener"
        onAction={() => setPage("studio")}
      />
    ),
    "api-gateway": <ApiGateway />,
    validation: <Validation onNavigate={setPage} />,
    analyzer: (
      <AnalyzerPage
        onNavigate={setPage}
        onViewInArchitecture={openFindingInStudio}
      />
    ),
    simulations: <Simulations />,
    settings: <SettingsPage />,
  }[page]

  return (
    <AppShell page={page} onNavigate={setPage}>
      {content}
    </AppShell>
  )
}
