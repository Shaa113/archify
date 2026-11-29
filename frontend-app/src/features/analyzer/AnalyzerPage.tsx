import { useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleX,
  Clock3,
  Filter,
  History,
  Lightbulb,
  Play,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import type { Page } from "../../App"
import { Badge, Button, Card, PageHeader, Select } from "../../components/ui"
import { isApiConfigured } from "../../config/env"
import { AnalyzerDetailPanel } from "./AnalyzerDetailPanel"
import { AnalyzerFindingCard } from "./AnalyzerFindingCard"
import { AnalyzerHistory } from "./AnalyzerHistory"
import { sampleFindings } from "./sampleData"
import type {
  AnalysisSeverity,
  AnalysisStatus,
  AnalyzerFinding,
  ReviewState,
} from "./types"

type FilterTab = "all" | AnalysisSeverity

const stages = [
  "Reading architecture graph",
  "Checking structural rules",
  "Evaluating configuration",
  "Reviewing capacity assumptions",
  "Prioritizing recommendations",
]

const categories = [
  ["Structural", 6, "1 error", "red"],
  ["Configuration", 5, "5 passed", "green"],
  ["Scalability", 4, "1 warning", "amber"],
  ["Reliability", 3, "1 warning", "amber"],
  ["Performance", 4, "1 warning", "amber"],
  ["Optimization", 2, "1 suggestion", "violet"],
] as const

export function AnalyzerPage({
  onNavigate,
  onViewInArchitecture,
}: {
  onNavigate: (page: Page) => void
  onViewInArchitecture: (finding: AnalyzerFinding) => void
}) {
  const [architectureId, setArchitectureId] = useState("commerce-v2")
  const [status, setStatus] = useState<AnalysisStatus>("completed-with-errors")
  const [stage, setStage] = useState(0)
  const [filter, setFilter] = useState<FilterTab>("all")
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState("severity")
  const [selected, setSelected] = useState<AnalyzerFinding | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [reviews, setReviews] = useState<Record<string, ReviewState>>({})

  const counts = {
    error: sampleFindings.filter((finding) => finding.severity === "error")
      .length,
    warning: sampleFindings.filter((finding) => finding.severity === "warning")
      .length,
    passed: 21,
    suggestion: sampleFindings.filter(
      (finding) => finding.severity === "suggestion",
    ).length,
  }

  const filtered = useMemo(() => {
    const severityOrder = { error: 0, warning: 1, suggestion: 2, passed: 3 }
    return sampleFindings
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
  }, [filter, query, sort])

  function runAnalysis() {
    if (!architectureId) {
      setStatus("no-architecture")
      return
    }
    setStatus("analyzing")
    setStage(0)
    stages.forEach((_, index) => {
      window.setTimeout(() => setStage(index), index * 360)
    })
    window.setTimeout(() => setStatus("completed-with-errors"), 1900)
  }

  function setReview(id: string, state: ReviewState) {
    setReviews((current) => ({ ...current, [id]: state }))
  }

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "All Findings", count: sampleFindings.length },
    { id: "error", label: "Errors", count: counts.error },
    { id: "warning", label: "Warnings", count: counts.warning },
    { id: "passed", label: "Passed", count: 2 },
    { id: "suggestion", label: "Suggestions", count: counts.suggestion },
  ]

  return (
    <div className="analyzer-page">
      <PageHeader
        eyebrow="Understand your architecture before it breaks"
        title="Architecture Analyzer"
        description="Detect structural risks, uncover bottlenecks, and improve your design."
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowHistory(true)}>
              <History size={16} />
              View Previous Analysis
            </Button>
            <Button onClick={runAnalysis} disabled={status === "analyzing"}>
              {status === "analyzing" ? (
                <RefreshCw className="spin-icon" size={16} />
              ) : (
                <ScanSearch size={16} />
              )}
              {status === "analyzing" ? "Analyzing…" : "Run Analysis"}
            </Button>
          </>
        }
      />
      <div className="analyzer-context">
        <label>
          <span>Architecture</span>
          <select
            value={architectureId}
            onChange={(event) => {
              setArchitectureId(event.target.value)
              setStatus(event.target.value ? "not-analyzed" : "no-architecture")
            }}
          >
            <option value="">Select an architecture</option>
            <option value="commerce-v2">Commerce Platform v2</option>
            <option value="url-shortener">Global URL Shortener</option>
            <option value="analytics">Real-time Analytics</option>
          </select>
          <ChevronDown size={14} />
        </label>
        <div>
          <Clock3 size={15} />
          <span>
            Last analyzed
            <strong>
              {status === "not-analyzed" || status === "no-architecture"
                ? "Not analyzed yet"
                : "Today at 10:42 AM"}
            </strong>
          </span>
        </div>
        <Badge tone="violet">Demo Data</Badge>
        <p>
          Sample analysis only. No live architecture analysis is being claimed.
        </p>
      </div>

      {status === "no-architecture" ? (
        <AnalyzerState
          icon={ScanSearch}
          title="Select an architecture to analyze"
          description="Choose a saved design above to inspect its graph, configuration, and applicable rules."
        />
      ) : status === "not-analyzed" ? (
        <AnalyzerState
          icon={Sparkles}
          title="This architecture has not been analyzed"
          description="Run analysis to check structural, configuration, scalability, reliability, and performance rules."
          action={<Button onClick={runAnalysis}>Run first analysis</Button>}
        />
      ) : status === "analyzing" ? (
        <Card className="analyzing-state">
          <div className="analysis-progress-ring">
            <ScanSearch size={24} />
          </div>
          <Badge tone="blue">Static analysis in progress</Badge>
          <h2>{stages[stage]}</h2>
          <p>
            Archify is evaluating configured rules. No live metrics are being
            generated.
          </p>
          <div className="analysis-progress">
            <i style={{ width: `${((stage + 1) / stages.length) * 100}%` }} />
          </div>
          <div className="analysis-stages">
            {stages.map((item, index) => (
              <span key={item} className={index <= stage ? "complete" : ""}>
                {index < stage ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <i>{index + 1}</i>
                )}
                {item}
              </span>
            ))}
          </div>
        </Card>
      ) : status === "failed" ? (
        <AnalyzerState
          icon={CircleX}
          title="Analysis could not be completed"
          description="The analysis service returned an error. Your architecture was not modified."
          action={<Button onClick={runAnalysis}>Try again</Button>}
        />
      ) : (
        <>
          <div className="analyzer-summary">
            <Card className="health-card">
              <div className="health-gauge">
                <strong>82</strong>
                <span>Health score</span>
              </div>
              <div>
                <Badge tone="amber">
                  <AlertTriangle size={12} />
                  Needs attention
                </Badge>
                <strong>Good foundation</strong>
                <p>Resolve the structural error before simulation.</p>
              </div>
            </Card>
            <SummaryCard
              icon={Filter}
              label="Total checks"
              value="24"
              tone="blue"
            />
            <SummaryCard icon={CircleX} label="Errors" value="1" tone="red" />
            <SummaryCard
              icon={AlertTriangle}
              label="Warnings"
              value="2"
              tone="amber"
            />
            <SummaryCard
              icon={ShieldCheck}
              label="Passed checks"
              value="21"
              tone="green"
            />
          </div>

          <Card className="analyzer-categories">
            <div className="section-heading">
              <div>
                <h2>Analysis coverage</h2>
                <p>Checks grouped by engineering concern</p>
              </div>
              <Badge tone="violet">6 categories</Badge>
            </div>
            <div className="category-grid">
              {categories.map(([name, count, result, tone]) => (
                <button key={name} onClick={() => setQuery(name)}>
                  <span className={`category-mark ${tone}`} />
                  <span>
                    <strong>{name}</strong>
                    <small>{count} checks</small>
                  </span>
                  <Badge tone={tone as "red" | "green" | "amber" | "violet"}>
                    {result}
                  </Badge>
                </button>
              ))}
            </div>
          </Card>

          <Card className="findings-explorer">
            <div className="findings-header">
              <div>
                <h2>Findings explorer</h2>
                <p>
                  Review evidence and recommended changes before simulation.
                </p>
              </div>
              <Button
                variant="secondary"
                onClick={() => onNavigate("simulations")}
              >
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
              <Select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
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
                    onView={() => onViewInArchitecture(finding)}
                  />
                ))
              ) : (
                <div className="findings-empty">
                  <Search size={24} />
                  <strong>No matching findings</strong>
                  <p>Adjust the filter or clear your search.</p>
                  <Button variant="ghost" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      {!isApiConfigured && status !== "analyzing" && (
        <div className="analyzer-backend-note">
          <Lightbulb size={16} />
          <p>
            <strong>Demo mode:</strong> Analyzer endpoints are prepared but no
            backend is configured. Results shown here are typed sample data.
          </p>
        </div>
      )}
      {selected && (
        <AnalyzerDetailPanel
          finding={selected}
          reviewState={reviews[selected.id] || "open"}
          onClose={() => setSelected(null)}
          onReview={() => setReview(selected.id, "reviewed")}
          onDismiss={() => {
            setReview(selected.id, "dismissed")
            setSelected(null)
          }}
          onView={() => onViewInArchitecture(selected)}
        />
      )}
      {showHistory && <AnalyzerHistory onClose={() => setShowHistory(false)} />}
    </div>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Filter
  label: string
  value: string
  tone: string
}) {
  return (
    <Card className="analyzer-stat">
      <span className={`summary-icon ${tone}`}>
        <Icon size={18} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </Card>
  )
}

function AnalyzerState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: typeof ScanSearch
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <Card className="analyzer-empty-state">
      <span>
        <Icon size={27} />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </Card>
  )
}
