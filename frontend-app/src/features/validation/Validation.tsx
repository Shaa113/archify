import { useEffect, useState } from "react"
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleX,
  FileCheck2,
  RefreshCw,
  Workflow,
} from "lucide-react"
import type { Page } from "../../App"
import { Badge, Button, Card, PageHeader, Select } from "../../components/ui"
import {
  listArchitectures,
  validateArchitecture,
  type ArchitectureSummary,
  type ValidationFinding,
  type ValidationReport,
} from "../../services/architectureService"

export function Validation({
  onNavigate,
  onOpenInStudio,
}: {
  onNavigate: (page: Page) => void
  onOpenInStudio: (architectureId: string, nodeId?: string, severity?: "error" | "warning", message?: string) => void
}) {
  const [architectures, setArchitectures] = useState<ArchitectureSummary[]>([])
  const [architectureId, setArchitectureId] = useState("")
  const [report, setReport] = useState<ValidationReport | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    listArchitectures()
      .then((items) => {
        if (!active) return
        setArchitectures(items)
        setArchitectureId(items[0]?._id ?? "")
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load architectures.")
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function runValidation(id: string) {
    if (!id) return
    setIsValidating(true)
    setError("")
    try {
      const result = await validateArchitecture(id)
      setReport({ valid: result.valid, errors: result.errors, warnings: result.warnings })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Validation failed.")
      setReport(null)
    } finally {
      setIsValidating(false)
    }
  }

  useEffect(() => {
    if (!architectureId) {
      setReport(null)
      return
    }
    void runValidation(architectureId)
  }, [architectureId])

  const selected = architectures.find((item) => item._id === architectureId)
  const allFindings: ValidationFinding[] = report ? [...report.errors, ...report.warnings] : []
  const errorCount = report?.errors.length ?? 0
  const warningCount = report?.warnings.length ?? 0
  const totalRules = 8
  const passedCount = Math.max(0, totalRules - Math.min(totalRules, errorCount + warningCount))
  const score = report ? Math.max(0, Math.round(100 - errorCount * 15 - warningCount * 5)) : 0

  return (
    <div>
      <PageHeader
        eyebrow={selected ? selected.name : "Validation"}
        title="Architecture validation"
        description="Deterministic structural checks run on your saved architecture graph."
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            {architectureId && (
              <Button variant="secondary" disabled={isValidating} onClick={() => void runValidation(architectureId)}>
                <RefreshCw size={15} />
                {isValidating ? "Validating…" : "Re-validate"}
              </Button>
            )}
            <Button onClick={() => (architectureId ? onOpenInStudio(architectureId) : onNavigate("studio"))}>
              <Workflow size={16} />
              Open in Studio
            </Button>
          </div>
        }
      />

      {error && <p role="alert" className="settings-alert settings-alert-error">{error}</p>}

      {isLoading ? (
        <Card className="empty-state"><p>Loading saved architectures…</p></Card>
      ) : !architectures.length ? (
        <Card className="empty-state">
          <span className="empty-icon"><FileCheck2 size={24} /></span>
          <h2>Save an architecture first</h2>
          <p>Validation inspects your saved components and connections in MongoDB.</p>
          <Button onClick={() => onNavigate("studio")}>Open Studio</Button>
        </Card>
      ) : (
        <>
          <div style={{ marginBottom: 14 }}>
            <Card>
              <div style={{ padding: 16 }}>
                <Select
                  label="Saved architecture"
                  value={architectureId}
                  onChange={(event) => setArchitectureId(event.target.value)}
                >
                  {architectures.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.name} ({item.nodeCount} components)
                    </option>
                  ))}
                </Select>
              </div>
            </Card>
          </div>

          {report && (
            <>
              <Card className="validation-summary">
                <div className="score-ring">
                  <strong>{score}</strong>
                  <span>/100</span>
                </div>
                <div>
                  <Badge tone={report.valid && warningCount === 0 ? "green" : errorCount > 0 ? "red" : "amber"}>
                    {report.valid && warningCount === 0 ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                    {report.valid ? (warningCount ? "Valid with warnings" : "All checks passed") : "Invalid structure"}
                  </Badge>
                  <h2>
                    {report.valid
                      ? warningCount === 0
                        ? "No structural errors or warnings"
                        : `Valid graph with ${warningCount} warning${warningCount === 1 ? "" : "s"}`
                      : `${errorCount} error${errorCount === 1 ? "" : "s"} must be fixed`}
                  </h2>
                  <p>
                    Evaluated {totalRules} structural rules against the saved graph ({selected?.nodeCount ?? 0} components).
                  </p>
                </div>
                <div className="summary-counts">
                  <span><b className="red">{errorCount}</b> Errors</span>
                  <span><b className="amber">{warningCount}</b> Warnings</span>
                  <span><b className="green">{passedCount}</b> Passed</span>
                </div>
              </Card>

              <Card>
                <div className="section-heading">
                  <div>
                    <h2>Findings</h2>
                    <p>Click a finding to highlight the affected node in Studio</p>
                  </div>
                  <Badge>{allFindings.length} finding{allFindings.length === 1 ? "" : "s"}</Badge>
                </div>
                {allFindings.length ? (
                  <div className="finding-list">
                    {allFindings.map((finding, index) => {
                      const isError = finding.severity === "error"
                      const Icon = isError ? CircleX : AlertTriangle
                      const targetNodeId = finding.nodeIds[0]
                      return (
                        <button
                          className="finding"
                          key={`${finding.code}-${index}`}
                          onClick={() =>
                            onOpenInStudio(architectureId, targetNodeId, finding.severity, finding.message)
                          }
                        >
                          <span className={`finding-icon ${isError ? "red" : "amber"}`}>
                            <Icon size={18} />
                          </span>
                          <span>
                            <strong>{finding.message}</strong>
                            <small>
                              Rule: {finding.code}
                              {finding.nodeIds.length ? ` · Nodes: ${finding.nodeIds.length}` : ""}
                            </small>
                          </span>
                          <Badge tone={isError ? "red" : "amber"}>
                            {isError ? "Error" : "Warning"}
                          </Badge>
                          <ArrowRight size={16} />
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="empty-state" style={{ minHeight: 180 }}>
                    <span className="empty-icon"><CheckCircle2 size={24} /></span>
                    <h2>Graph passed all structural checks</h2>
                    <p>Your architecture has an entry point, connected flow, database path, and cache coverage.</p>
                  </div>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
