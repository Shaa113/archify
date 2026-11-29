import { useEffect, useState } from "react"
import { ArrowRight, Boxes, Clock3, MoreHorizontal, Play, Plus, ShieldCheck, Sparkles, Workflow, Zap } from "lucide-react"
import { BlueprintGenerator } from "../generation/BlueprintGenerator"
import type { Page } from "../../App"
import { Badge, Button, Card, PageHeader } from "../../components/ui"
import { useAuth } from "../../hooks/useAuth"
import { apiRequest } from "../../services/apiClient"
import type { ArchitectureSummary } from "../../services/architectureService"
import type { SimulationRun } from "../../services/simulationService"

interface DashboardSummary {
  architectureCount: number
  simulationCount: number
  analysisCount: number
  blueprintCount: number
  latestSimulation: SimulationRun | null
  latestAnalysis: {
    id: string
    architectureName: string
    status: string
    score: number
    errors: number
    warnings: number
    analyzedAt: string
  } | null
  recentArchitectures: ArchitectureSummary[]
  recentActivity: {
    id: string
    type: string
    title: string
    detail: string
    createdAt: string
  }[]
}

export function Dashboard({
  onNavigate,
  onOpenArchitecture,
}: {
  onNavigate: (page: Page) => void
  onOpenArchitecture: (id: string) => void
}) {
  const { user } = useAuth()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    apiRequest<{ summary: DashboardSummary }>("/api/dashboard/summary")
      .then((res) => {
        if (active) setSummary(res.summary)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load workspace data.")
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const firstName = user?.name.split(" ")[0] ?? "there"
  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"

  const architectures = summary?.recentArchitectures ?? []
  const activity = summary?.recentActivity ?? []

  return (
    <div className="dashboard">
      <PageHeader
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        title={`${greeting}, ${firstName}`}
        description="Design, validate, simulate, and analyze your system architectures."
        actions={
          <Button onClick={() => onNavigate("studio")}>
            <Plus size={17} />
            Create Architecture
          </Button>
        }
      />
      <section className="hero-banner">
        <div>
          <Badge tone="violet">
            <Sparkles size={12} />
            Architecture workspace
          </Badge>
          <h2>
            Turn system ideas into
            <br />
            production-ready designs.
          </h2>
          <p>
            Model services, validate topology, and run deterministic capacity simulations backed by MongoDB.
          </p>
          <Button variant="secondary" onClick={() => onNavigate("studio")}>
            Open Studio <ArrowRight size={16} />
          </Button>
        </div>
        <div className="hero-diagram" aria-hidden="true">
          <span className="diagram-node one">API</span>
          <span className="diagram-line line-one" />
          <span className="diagram-node two">App</span>
          <span className="diagram-line line-two" />
          <span className="diagram-node three">DB</span>
        </div>
      </section>
      <BlueprintGenerator />
      {error && <p role="alert" className="settings-alert settings-alert-error">{error}</p>}
      <div className="stats-grid">
        <Card>
          <span className="stat-icon blue"><Boxes size={20} /></span>
          <div>
            <p>Saved architectures</p>
            <strong>{isLoading ? "—" : summary?.architectureCount ?? 0}</strong>
            <small>{summary?.blueprintCount ?? 0} AI blueprints saved</small>
          </div>
        </Card>
        <Card>
          <span className="stat-icon violet"><Play size={20} /></span>
          <div>
            <p>Simulation runs</p>
            <strong>{isLoading ? "—" : summary?.simulationCount ?? 0}</strong>
            <small>
              {summary?.latestSimulation
                ? `Latest: ${summary.latestSimulation.results.throughputRps.toLocaleString()} req/s`
                : "No simulation runs yet"}
            </small>
          </div>
        </Card>
        <Card>
          <span className="stat-icon teal"><ShieldCheck size={20} /></span>
          <div>
            <p>Latest analysis score</p>
            <strong>{summary?.latestAnalysis ? `${summary.latestAnalysis.score}/100` : "—"}</strong>
            <small>
              {summary?.latestAnalysis
                ? `${summary.latestAnalysis.architectureName} · ${summary.latestAnalysis.errors} error(s)`
                : "Run an analysis to see status"}
            </small>
          </div>
        </Card>
      </div>
      <div className="dashboard-grid">
        <Card className="projects-card">
          <div className="section-heading">
            <div>
              <h2>Recent architectures</h2>
              <p>Continue where you left off</p>
            </div>
            <Button variant="ghost" onClick={() => onNavigate("architectures")}>
              View all <ArrowRight size={15} />
            </Button>
          </div>
          <div className="project-list">
            {architectures.map((architecture) => (
              <button
                className="project-row"
                key={architecture._id}
                onClick={() => onOpenArchitecture(architecture._id)}
              >
                <span className="project-icon teal"><Workflow size={19} /></span>
                <span className="project-name">
                  <strong>{architecture.name}</strong>
                  <small>{architecture.description || "Architecture design"}</small>
                </span>
                <Badge>{architecture.nodeCount} components</Badge>
                <span className="updated">
                  <Clock3 size={13} />
                  {new Date(architecture.updatedAt).toLocaleDateString()}
                </span>
                <MoreHorizontal size={17} />
              </button>
            ))}
            {!isLoading && !architectures.length && (
              <div className="empty-state">
                <h2>No saved architectures</h2>
                <p>Create a design in the studio and save it to your workspace.</p>
                <Button onClick={() => onNavigate("studio")}><Plus size={16} />Create architecture</Button>
              </div>
            )}
          </div>
        </Card>
        <Card>
          <div className="section-heading">
            <div>
              <h2>Quick start</h2>
              <p>Use a proven pattern</p>
            </div>
          </div>
          <div className="template-list">
            <button onClick={() => onNavigate("templates")}><span className="template-num n1">01</span><span><strong>System design problems</strong><small>Browse learning scenarios</small></span><ArrowRight size={16} /></button>
            <button onClick={() => onNavigate("studio")}><span className="template-num n2">02</span><span><strong>Blank architecture</strong><small>Start with the component library</small></span><ArrowRight size={16} /></button>
          </div>
        </Card>
        <Card className="activity-card">
          <div className="section-heading">
            <div>
              <h2>Recent activity</h2>
              <p>Simulations and analyses in MongoDB</p>
            </div>
          </div>
          {activity.map((item) => (
            <div className="timeline" key={item.id}>
              <span />
              <p>
                <strong>{item.title}</strong>
                <small>{item.detail} · {new Date(item.createdAt).toLocaleString()}</small>
              </p>
            </div>
          ))}
          {!isLoading && !activity.length && (
            <div className="timeline">
              <span />
              <p>
                <strong>No activity yet</strong>
                <small>Run a simulation or analysis to see real history here.</small>
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
