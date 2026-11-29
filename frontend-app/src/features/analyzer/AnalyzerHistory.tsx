import { useState } from "react"
import { ArrowRight, GitCompare, History } from "lucide-react"
import { Badge, Button, Drawer, Select } from "../../components/ui"
import { sampleHistory } from "./sampleData"

export function AnalyzerHistory({ onClose }: { onClose: () => void }) {
  const [selectedRun, setSelectedRun] = useState("run-104")
  const [baseRun, setBaseRun] = useState("run-103")
  const [compareRun, setCompareRun] = useState("run-104")
  const [compared, setCompared] = useState(false)
  return (
    <Drawer title="Analysis history" onClose={onClose}>
      <div className="history-content">
        <div className="history-demo">
          <Badge tone="violet">Demo Data</Badge>
          <p>Sample saved runs illustrate history and comparison states.</p>
        </div>
        <div className="history-list">
          {sampleHistory.map((run, index) => (
            <article key={run.id}>
              <span className="history-icon">
                <History size={17} />
              </span>
              <div>
                <strong>{run.analyzedAt}</strong>
                <small>{run.revision}</small>
                <span>
                  <Badge tone="red">{run.errors} errors</Badge>
                  <Badge tone="amber">{run.warnings} warnings</Badge>
                  <Badge tone="green">{run.passed} passed</Badge>
                </span>
              </div>
              <Button variant="ghost" onClick={() => setSelectedRun(run.id)}>
                {selectedRun === run.id ? "Viewing" : "View"}{" "}
                <ArrowRight size={14} />
              </Button>
              {index === 0 && <Badge tone="blue">Latest</Badge>}
            </article>
          ))}
        </div>
        <div className="compare-panel">
          <div className="section-heading">
            <div>
              <h2>Compare runs</h2>
              <p>Identify changes between saved analyses</p>
            </div>
            <GitCompare size={18} />
          </div>
          <div className="compare-selects">
            <Select
              label="Base run"
              value={baseRun}
              onChange={(event) => {
                setBaseRun(event.target.value)
                setCompared(false)
              }}
            >
              <option value="run-103">v11 · Yesterday</option>
              <option value="run-102">v10 · Jun 14</option>
            </Select>
            <Select
              label="Compare with"
              value={compareRun}
              onChange={(event) => {
                setCompareRun(event.target.value)
                setCompared(false)
              }}
            >
              <option value="run-104">v12 · Current</option>
              <option value="run-103">v11 · Yesterday</option>
            </Select>
          </div>
          <div className="compare-action">
            <Button
              onClick={() => setCompared(true)}
              disabled={baseRun === compareRun}
            >
              <GitCompare size={14} />
              Compare analyses
            </Button>
          </div>
          {compared && (
            <div className="compare-result">
              <span>
                <b className="green">1</b> Resolved
              </span>
              <span>
                <b className="amber">0</b> New
              </span>
              <span>
                <b>3</b> Persistent
              </span>
              <span>
                <b className="green">1</b> Improved
              </span>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  )
}
