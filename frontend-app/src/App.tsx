import { useEffect, useState } from "react"
import { AppShell } from "./components/layout/AppShell"
import { ToastProvider } from "./components/ui"
import { Dashboard } from "./features/dashboard/Dashboard"
import { ArchitectureStudio } from "./features/architectures/ArchitectureStudio"
import { ArchitectureList } from "./features/architectures/ArchitectureList"
import { ProblemLibrary } from "./features/problems/ProblemLibrary"
import type { SystemDesignProblem } from "./features/problems/problemTypes"
import { ApiGateway } from "./features/api-gateway/ApiGateway"
import { Validation } from "./features/validation/Validation"
import { Simulations } from "./features/simulations/Simulations"
import { AnalyzerPage } from "./features/analyzer/AnalyzerPage"
import { LoginPage, SignupPage } from "./features/auth/AuthPages"
import { SettingsPage } from "./features/settings/SettingsPage"
import { useAuth } from "./hooks/useAuth"
import { useSettings } from "./hooks/useSettings"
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
  const { isAuthenticated, isLoading, restoreSession } = useAuth()
  const { settings, updateSettings, syncError } = useSettings(isAuthenticated)
  const [page, setPage] = useState<Page>("dashboard")
  const [studioFinding, setStudioFinding] = useState<AnalyzerFinding | null>(null)
  const [studioArchitectureId, setStudioArchitectureId] = useState<string | null>(null)
  const [studioStarter, setStudioStarter] = useState<SystemDesignProblem | null>(null)
  const [authView, setAuthView] = useState<AuthView>("login")

  useEffect(() => {
    void restoreSession()
  }, [restoreSession])

  if (isLoading) {
    return <div className="auth-page"><p>Restoring your session…</p></div>
  }

  // ── Authentication gate ────────────────────────────────────────────────────
  if (!isAuthenticated) {
    return authView === "login" ? (
      <LoginPage
        onNavigateToSignup={() => setAuthView("signup")}
        theme={settings.theme}
        onToggleTheme={() => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })}
      />
    ) : (
      <SignupPage
        onNavigateToLogin={() => setAuthView("login")}
        theme={settings.theme}
        onToggleTheme={() => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })}
      />
    )
  }

  function openFindingInStudio(finding: AnalyzerFinding, architectureId?: string) {
    setStudioArchitectureId(architectureId ?? null)
    setStudioStarter(null)
    setStudioFinding(finding)
    setPage("studio")
  }

  function openValidationFindingInStudio(
    architectureId: string,
    nodeId?: string,
    severity: "error" | "warning" = "error",
    message?: string,
  ) {
    setStudioArchitectureId(architectureId)
    setStudioStarter(null)
    setStudioFinding(
      nodeId
        ? {
          id: `validation-${nodeId}`,
          ruleId: "VAL-GRAPH",
          severity,
          category: "Structural",
          title: message || "Validation finding",
          affected: nodeId,
          componentIds: [nodeId],
          explanation: message || "Highlighted from structural validation.",
          whyItMatters: "Structural issues affect routing and reliability.",
          recommendation: "Inspect and update connections in the studio.",
          evidence: "Detected by structural graph validation.",
          assumptions: "Static graph topology check.",
          impact: "May block simulation or reduce reliability.",
          tradeoffs: "Review component responsibilities before changing edges.",
        }
        : null,
    )
    setPage("studio")
  }

  function navigate(nextPage: Page) {
    if (nextPage === "studio") {
      setStudioArchitectureId(null)
      setStudioStarter(null)
    }
    setPage(nextPage)
  }

  function openArchitecture(id: string) {
    setStudioArchitectureId(id)
    setStudioStarter(null)
    setPage("studio")
  }

  function startProblem(problem: SystemDesignProblem) {
    setStudioArchitectureId(null)
    setStudioStarter(problem)
    setPage("studio")
  }

  const content = {
    dashboard: <Dashboard onNavigate={navigate} onOpenArchitecture={openArchitecture} />,
    architectures: <ArchitectureList onOpen={openArchitecture} onCreate={() => navigate("studio")} />,
    studio: (
      <ArchitectureStudio
        onNavigate={navigate}
        analysisFinding={studioFinding}
        onClearFinding={() => setStudioFinding(null)}
        architectureId={studioArchitectureId}
        onArchitectureSaved={setStudioArchitectureId}
        starter={studioStarter}
      />
    ),
    templates: <ProblemLibrary onStart={startProblem} />,
    "api-gateway": <ApiGateway />,
    validation: <Validation onNavigate={setPage} onOpenInStudio={openValidationFindingInStudio} />,
    analyzer: (
      <AnalyzerPage
        onNavigate={setPage}
        onViewInArchitecture={openFindingInStudio}
      />
    ),
    simulations: <Simulations defaultRps={settings.defaultSimulationRps} />,
    settings: <SettingsPage settings={settings} updateSettings={updateSettings} syncError={syncError} />,
  }[page]

  return (
    <ToastProvider>
      <AppShell
        page={page}
        onNavigate={navigate}
        theme={settings.theme}
        onToggleTheme={() => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })}
      >
        {content}
      </AppShell>
    </ToastProvider>
  )
}
