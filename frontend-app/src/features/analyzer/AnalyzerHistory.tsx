import { useState } from "react"
import { ArrowRight, GitCompare, History } from "lucide-react"
import { Badge, Button, Drawer, Select } from "../../components/ui"
import type { AnalysisRun } from "./types"

export function AnalyzerHistory({
  history,
  activeRunId,
  onSelectRun,
  onClose,
}: {
  history: AnalysisRun[]
  activeRunId: string
  onSelectRun: (runId: string) => void
  onClose: () => void
}) {
  const [baseRun, setBaseRun] = useState(history[1]?.id ?? history[0]?.id ?? "")
  const [compareRun, setCompareRun] = useState(history[0]?.id ?? "")

  const base = history.find((run) => run.id === baseRun)
  const target = history.find((run) => run.id === compareRun)

  return (
    <Drawer title="Analysis history" onClose={onClose}>
      <div className="history-content">
        {!history.length ? (
          <div className="empty-state" style={{ minHeight: 220 }}>
            <span className="empty-icon"><History size={22} /></span>
            <h2>No saved runs yet</h2>
            <p>Run an analysis to record snapshots over time.</p>
          </div>
        ) : (
          <>
            <div className="history-list">
              {history.map((run, index) => (
                <article key={run.id}>
                  <span className="history-icon">
                    <History size={17} />
                  </span>
                  <div>
                    <strong>{new Date(run.analyzedAt).toLocaleString()}</strong>
                    <small>{run.revision} · {run.status}</small>
                    <span>
                      <Badge tone="red">{run.errors} errors</Badge>
                      <Badge tone="amber">{run.warnings} warnings</Badge>
                      <Badge tone="green">{run.passed} passed</Badge>
                    </span>
                  </div>
                  <Button variant="ghost" onClick={() => onSelectRun(run.id)}>
                    {activeRunId === run.id ? "Viewing" : "View"} <ArrowRight size={14} />
                  </Button>
                  {index === 0 && <Badge tone="blue">Latest</Badge>}
                </article>
              ))}
            </div>

            {history.length >= 2 && (
              <div className="compare-panel">
                <div className="section-heading">
                  <div>
                    <h2>Compare runs</h2>
                    <p>Delta between two saved analyses</p>
                  </div>
                  <GitCompare size={18} />
                </div>
                <div className="compare-selects">
                  <Select label="Base run" value={baseRun} onChange={(e) => setBaseRun(e.target.value)}>
                    {history.map((run) => (
                      <option key={run.id} value={run.id}>
                        {run.revision} · {new Date(run.analyzedAt).toLocaleTimeString()}
                      </option>
                    ))}
                  </Select>
                  <Select label="Compare with" value={compareRun} onChange={(e) => setCompareRun(e.target.value)}>
                    {history.map((run) => (
                      <option key={run.id} value={run.id}>
                        {run.revision} · {new Date(run.analyzedAt).toLocaleTimeString()}
                      </option>
                    ))}
                  </Select>
                </div>
                {base && target && (
                  <div className="compare-result">
                    <span>
                      <b className={target.errors <= base.errors ? "green" : "red"}>
                        {target.errors - base.errors >= 0 ? "+" : ""}{target.errors - base.errors}
                      </b>
                      Errors delta
                    </span>
                    <span>
                      <b className={target.warnings <= base.warnings ? "green" : "amber"}>
                        {target.warnings - base.warnings >= 0 ? "+" : ""}{target.warnings - base.warnings}
                      </b>
                      Warnings delta
                    </span>
                    <span>
                      <b className="green">
                        {target.passed - base.passed >= 0 ? "+" : ""}{target.passed - base.passed}
                      </b>
                      Passed delta
                    </span>
                    <span>
                      <b>{target.revision}</b>
                      Target
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Drawer>
  )
}
