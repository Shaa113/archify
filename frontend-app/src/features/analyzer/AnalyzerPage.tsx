import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  CircleX,
  Clock3,
  History,
  Play,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import type { Page } from "../../App"
import { Badge, Button, Card, PageHeader, Select, useToast } from "../../components/ui"
import {
  getArchitecture,
  listArchitectures,
  saveArchitecture,
  type ArchitectureSummary,
} from "../../services/architectureService"
import { analyzerService, type AnalysisResponse } from "../../services/analyzerService"
import { ApiError } from "../../services/apiClient"
import { AnalyzerDetailPanel } from "./AnalyzerDetailPanel"
import { AnalyzerFindingCard } from "./AnalyzerFindingCard"
import { AnalyzerHistory } from "./AnalyzerHistory"
import type {
  AnalysisRun,
  AnalysisSeverity,
  AnalysisStatus,
  AnalyzerFinding,
  ReviewState,
} from "./types"

type FilterTab = "all" | AnalysisSeverity

export function AnalyzerPage({
  onNavigate,
  onViewInArchitecture,
}: {
  onNavigate: (page: Page) => void
  onViewInArchitecture: (finding: AnalyzerFinding, architectureId?: string) => void
}) {
  const [architectures, setArchitectures] = useState<ArchitectureSummary[]>([])
  const [architectureId, setArchitectureId] = useState("")
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null)
  const [history, setHistory] = useState<AnalysisRun[]>([])
  const [status, setStatus] = useState<AnalysisStatus>("not-analyzed")
  const [isLoadingArchs, setIsLoadingArchs] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<FilterTab>("all")
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState("severity")
  const [selected, setSelected] = useState<AnalyzerFinding | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [undoSnapshot, setUndoSnapshot] = useState<{
    architectureId: string
    name: string
    description: string
    nodes: unknown[]
    edges: unknown[]
  } | null>(null)
  const [undoing, setUndoing] = useState(false)
  const { pushToast } = useToast()

  useEffect(() => {
    let active = true
    listArchitectures()
      .then((items) => {
        if (!active) return
        setArchitectures(items)
        if (items.length === 0) {
          setStatus("no-architecture")
        } else {
          setArchitectureId(items[0]._id)
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load architectures.")
          setStatus("failed")
        }
      })
      .finally(() => {
        if (active) setIsLoadingArchs(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!architectureId) return
    let active = true
    setError("")
    setSelected(null)

    Promise.all([
      analyzerService.getLatest(architectureId).catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }),
      analyzerService.getHistory(architectureId).catch(() => [] as AnalysisRun[]),
    ])
      .then(([latest, runs]) => {
        if (!active) return
        setHistory(runs)
        if (!latest) {
          setAnalysis(null)
          setStatus("not-analyzed")
          return
        }
        setAnalysis(latest)
        const hasErrors = latest.findings.some((f) => f.severity === "error")
        setStatus(hasErrors ? "completed-with-errors" : "completed")
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load analysis.")
          setStatus("failed")
        }
      })

    return () => {
      active = false
    }
  }, [architectureId])

  async function runAnalysis() {
    if (!architectureId) {
      setStatus("no-architecture")
      return
    }
    setStatus("analyzing")
    setError("")
    try {
      const result = await analyzerService.analyze(architectureId)
      const runs = await analyzerService.getHistory(architectureId).catch(() => [] as AnalysisRun[])
      setAnalysis(result)
      setHistory(runs)
      const hasErrors = result.findings.some((f) => f.severity === "error")
      setStatus(hasErrors ? "completed-with-errors" : "completed")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analysis failed.")
      setStatus("failed")
    }
  }

  async function selectRun(runId: string) {
    setError("")
    try {
      const loaded = await analyzerService.getById(runId)
      setAnalysis(loaded)
      const hasErrors = loaded.findings.some((f) => f.severity === "error")
      setStatus(hasErrors ? "completed-with-errors" : "completed")
      setShowHistory(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load analysis run.")
    }
  }

  async function setReview(findingId: string, state: ReviewState) {
    if (!analysis) return
    try {
      const updated = await analyzerService.updateReview(analysis.id, findingId, state)
      setAnalysis(updated)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save review state.")
    }
  }

  async function handleApplyFinding(findingId: string) {
    if (!analysis || !architectureId) return
    const before = await getArchitecture(architectureId)
    const snapshot = {
      architectureId,
      name: before.name,
      description: before.description,
      nodes: before.nodes,
      edges: before.edges,
    }
    await analyzerService.applyFinding(analysis.id, findingId)
    setUndoSnapshot(snapshot)
    pushToast("Suggested change applied to architecture.", "success")
    setSelected(null)
    await runAnalysis()
  }

  async function handleUndo() {
    if (!undoSnapshot) return
    setUndoing(true)
    setError("")
    try {
      await saveArchitecture(
        {
          name: undoSnapshot.name,
          description: undoSnapshot.description,
          nodes: undoSnapshot.nodes,
          edges: undoSnapshot.edges,
        },
        undoSnapshot.architectureId,
      )
      setUndoSnapshot(null)
      pushToast("Restored previous architecture topology.", "success")
      await runAnalysis()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not undo change.")
    } finally {
      setUndoing(false)
    }
  }

  const findings = analysis?.findings ?? []
  const reviews = analysis?.reviews ?? {}

  const counts = useMemo(() => ({
    error: findings.filter((f) => f.severity === "error").length,
    warning: findings.filter((f) => f.severity === "warning").length,
    passed: findings.filter((f) => f.severity === "passed").length,
    suggestion: findings.filter((f) => f.severity === "suggestion").length,
  }), [findings])

  const score = analysis?.summary?.score ?? Math.max(0, 100 - counts.error * 15 - counts.warning * 5)

  const filtered = useMemo(() => {
    const severityOrder = { error: 0, warning: 1, suggestion: 2, passed: 3 }
    return findings
      .filter((finding) => filter === "all" || finding.severity === filter)
      .filter((finding) =>
        `${finding.title} ${finding.ruleId} ${finding.affected} ${finding.category}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .sort((a, b) =>
        sort === "component"
          ? a.affected.localeCompare(b.affected)
          : severityOrder[a.severity] - severityOrder[b.severity],
      )
  }, [findings, filter, query, sort])

  const selectedArch = architectures.find((a) => a._id === architectureId)

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "All Findings", count: findings.length },
    { id: "error", label: "Errors", count: counts.error },
    { id: "warning", label: "Warnings", count: counts.warning },
    { id: "passed", label: "Passed", count: counts.passed },
    { id: "suggestion", label: "Suggestions", count: counts.suggestion },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Rules-based architecture analyzer"
        title="Architecture Analyzer"
        description="Evaluate saved graph topology and latest simulation metrics for structural, reliability, and scaling risks."
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowHistory(true)} disabled={!architectureId}>
              <History size={15} />
              History ({history.length})
            </Button>
            <Button onClick={() => void runAnalysis()} disabled={!architectureId || status === "analyzing"}>
              <RefreshCw size={15} className={status === "analyzing" ? "spin-icon" : ""} />
              {status === "analyzing" ? "Analyzing…" : "Run analysis"}
            </Button>
          </>
        }
      />

      {error && <p role="alert" className="settings-alert settings-alert-error">{error}</p>}

      {undoSnapshot && undoSnapshot.architectureId === architectureId && (
        <div className="settings-alert settings-alert-success" role="status" style={{ justifyContent: "space-between" }}>
          <span>Topology updated. Undo is available until you reload this page.</span>
          <Button variant="secondary" onClick={() => void handleUndo()} disabled={undoing}>
            {undoing ? "Restoring…" : "Undo last change"}
          </Button>
        </div>
      )}

      {!isLoadingArchs && architectures.length > 0 && (
        <div className="analyzer-context">
          <Select
            label="Architecture"
            value={architectureId}
            onChange={(event) => setArchitectureId(event.target.value)}
          >
            {architectures.map((arch) => (
              <option key={arch._id} value={arch._id}>
                {arch.name}
              </option>
            ))}
          </Select>
          <div>
            <Clock3 size={15} />
            <span>
              Last analyzed
              <strong>{analysis ? new Date(analysis.analyzedAt).toLocaleString() : "Never"}</strong>
            </span>
          </div>
          <div>
            <ShieldCheck size={15} />
            <span>
              Components
              <strong>{selectedArch?.nodeCount ?? 0} nodes</strong>
            </span>
          </div>
          <p>Backed by MongoDB + latest simulation run</p>
        </div>
      )}

      {isLoadingArchs && (
        <Card className="analyzer-empty-state"><p>Loading saved architectures…</p></Card>
      )}

      {!isLoadingArchs && status === "no-architecture" && (
        <AnalyzerState
          icon={ScanSearch}
          title="Save an architecture first"
          description="Create and save a design in Architecture Studio before running the analyzer."
          action={<Button onClick={() => onNavigate("studio")}>Open Studio</Button>}
        />
      )}

      {!isLoadingArchs && status === "not-analyzed" && (
        <AnalyzerState
          icon={Sparkles}
          title="Ready to analyze"
          description="Run rules-based checks against this saved architecture and its latest simulation run."
          action={<Button onClick={() => void runAnalysis()}>Run analysis</Button>}
        />
      )}

      {status === "analyzing" && (
        <Card className="analyzing-state">
          <div className="analysis-progress-ring"><ScanSearch size={24} /></div>
          <h2>Analyzing architecture</h2>
          <p>Running structural validation and simulation bottleneck checks…</p>
        </Card>
      )}

      {(status === "completed" || status === "completed-with-errors") && analysis && (
        <>
          <div className="analyzer-summary">
            <Card className="health-card">
              <div className="health-gauge">
                <strong>{score}</strong>
                <span>SCORE</span>
              </div>
              <div>
                <Badge tone={counts.error > 0 ? "red" : counts.warning > 0 ? "amber" : "green"}>
                  {counts.error > 0 ? "Needs fixes" : counts.warning > 0 ? "Review warnings" : "Healthy"}
                </Badge>
                <strong>{selectedArch?.name}</strong>
                <p>{findings.length} finding(s) recorded</p>
              </div>
            </Card>
            <SummaryCard icon={CircleX} label="Errors" value={String(counts.error)} tone="red" />
            <SummaryCard icon={AlertTriangle} label="Warnings" value={String(counts.warning)} tone="amber" />
            <SummaryCard icon={CheckCircle2} label="Passed" value={String(counts.passed)} tone="green" />
            <SummaryCard icon={Sparkles} label="Suggestions" value={String(counts.suggestion)} tone="blue" />
          </div>

          <Card className="findings-explorer">
            <div className="findings-header">
              <div>
                <h2>Findings explorer</h2>
                <p>Review evidence, trade-offs, and click through to Studio.</p>
              </div>
              <Button variant="secondary" onClick={() => onNavigate("simulations")}>
                Continue to Simulation <Play size={14} />
              </Button>
            </div>
            <div className="analyzer-tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  className={filter === tab.id ? "active" : ""}
                  onClick={() => setFilter(tab.id)}
                >
                  {tab.label}
                  <span>{tab.count}</span>
                </button>
              ))}
            </div>
            <div className="findings-tools">
              <label>
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search rule, component, or category"
                />
              </label>
              <Select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="severity">Sort by severity</option>
                <option value="component">Sort by component</option>
              </Select>
              <Badge>{filtered.length} shown</Badge>
            </div>
            <div className="analyzer-findings-list">
              {filtered.length ? (
                filtered.map((finding) => (
                  <AnalyzerFindingCard
                    key={finding.id}
                    finding={finding}
                    reviewState={reviews[finding.id] || "open"}
                    onOpen={() => setSelected(finding)}
                    onView={() => onViewInArchitecture(finding, architectureId)}
                  />
                ))
              ) : (
                <div className="findings-empty">
                  <Search size={24} />
                  <strong>No matching findings</strong>
                  <p>Adjust the filter or clear your search.</p>
                  <Button variant="ghost" onClick={() => setQuery("")}>Clear search</Button>
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      {selected && analysis && (
        <AnalyzerDetailPanel
          analysisId={analysis.id}
          finding={selected}
          reviewState={reviews[selected.id] || "open"}
          isApplied={(analysis.appliedFindingIds ?? []).includes(selected.id)}
          onClose={() => setSelected(null)}
          onReview={() => void setReview(selected.id, "reviewed")}
          onDismiss={() => {
            void setReview(selected.id, "dismissed")
            setSelected(null)
          }}
          onView={() => onViewInArchitecture(selected, architectureId)}
          onApply={handleApplyFinding}
          onNavigateTarget={(target) => onNavigate(target)}
        />
      )}
      {showHistory && (
        <AnalyzerHistory
          history={history}
          activeRunId={analysis?.id ?? ""}
          onSelectRun={(id) => void selectRun(id)}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  )
}

function SummaryCard({ icon: Icon, label, value, tone }: { icon: typeof CircleX; label: string; value: string; tone: string }) {
  return (
    <Card className="analyzer-stat">
      <span className={`summary-icon ${tone}`}><Icon size={18} /></span>
      <div><p>{label}</p><strong>{value}</strong></div>
    </Card>
  )
}

function AnalyzerState({ icon: Icon, title, description, action }: { icon: typeof ScanSearch; title: string; description: string; action?: React.ReactNode }) {
  return (
    <Card className="analyzer-empty-state">
      <span><Icon size={27} /></span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </Card>
  )
}
