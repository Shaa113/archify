import { useEffect, useState } from "react"
import {
  AlertTriangle,
  BarChart3,
  Clock3,
  Database,
  Gauge,
  Play,
  Server,
  Workflow,
  Zap,
} from "lucide-react"
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
} from "../../components/ui"
import {
  listArchitectures,
  type ArchitectureSummary,
} from "../../services/architectureService"
import {
  listSimulationRuns,
  runSimulation,
  type SimulationResult,
  type SimulationRun,
} from "../../services/simulationService"

const defaults = {
  incomingRps: 2500,
  durationSeconds: 900,
  serverCapacityRps: 800,
  serverInstances: 4,
  databaseCapacityQps: 1800,
  cacheHitRatePercent: 85,
  queriesPerRequest: 1,
}

export function Simulations({ defaultRps }: { defaultRps: number }) {
  const [architectures, setArchitectures] = useState<ArchitectureSummary[]>([])
  const [architectureId, setArchitectureId] = useState("")
  const [history, setHistory] = useState<SimulationRun[]>([])
  const [inputs, setInputs] = useState({ ...defaults, incomingRps: defaultRps })
  const [result, setResult] = useState<SimulationResult | null>(null)
  const [compareA, setCompareA] = useState("")
  const [compareB, setCompareB] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    listArchitectures()
      .then((items) => {
        if (active) {
          setArchitectures(items)
          setArchitectureId(items[0]?._id ?? "")
        }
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

  useEffect(() => {
    if (!architectureId) {
      setHistory([])
      setResult(null)
      return
    }
    let active = true
    listSimulationRuns(architectureId)
      .then((runs) => {
        if (active) {
          setHistory(runs)
          setResult(runs[0]?.results ?? null)
          setCompareA(runs[0]?._id ?? "")
          setCompareB(runs[1]?._id ?? "")
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load simulation history.")
      })
    return () => {
      active = false
    }
  }, [architectureId])

  function validateInputs() {
    if (inputs.incomingRps <= 0 || inputs.incomingRps > 10_000_000) return "Incoming RPS must be between 1 and 10,000,000."
    if (!Number.isInteger(inputs.durationSeconds) || inputs.durationSeconds <= 0 || inputs.durationSeconds > 86_400) return "Duration must be a whole number between 1 and 86,400 seconds."
    if (inputs.serverCapacityRps <= 0 || inputs.serverCapacityRps > 1_000_000) return "Server capacity must be between 1 and 1,000,000 RPS."
    if (!Number.isInteger(inputs.serverInstances) || inputs.serverInstances <= 0 || inputs.serverInstances > 10_000) return "Server instances must be a whole number between 1 and 10,000."
    if (inputs.databaseCapacityQps <= 0 || inputs.databaseCapacityQps > 10_000_000) return "Database capacity must be between 1 and 10,000,000 QPS."
    if (inputs.cacheHitRatePercent < 0 || inputs.cacheHitRatePercent > 100) return "Cache hit rate must be between 0% and 100%."
    if (inputs.queriesPerRequest <= 0 || inputs.queriesPerRequest > 100) return "Queries per request must be between 0.01 and 100."
    return ""
  }

  async function handleRun() {
    const validationError = validateInputs()
    if (validationError) {
      setError(validationError)
      return
    }
    setError("")
    setIsRunning(true)
    try {
      const run = await runSimulation({ architectureId, ...inputs })
      setResult(run.results)
      setHistory((current) => {
        const next = [run, ...current]
        setCompareA(next[0]?._id ?? "")
        setCompareB(next[1]?._id ?? "")
        return next
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Simulation failed.")
    } finally {
      setIsRunning(false)
    }
  }

  function updateInput(key: keyof typeof inputs, value: string) {
    setInputs((current) => ({ ...current, [key]: Number(value) }))
  }

  const selectedArchitecture = architectures.find((item) => item._id === architectureId)
  const peakUtilization = result?.components.reduce(
    (peak, component) => Math.max(peak, component.utilizationPercent),
    0,
  )

  return (
    <div>
      <PageHeader
        eyebrow={selectedArchitecture?.name ?? "System design"}
        title="Workload simulation"
        description="Run a deterministic capacity estimate against a saved architecture."
        actions={<Badge tone="blue">Backend model</Badge>}
      />
      {error && <p role="alert" className="settings-alert settings-alert-error">{error}</p>}
      <div className="simulation-layout">
        <Card className="simulation-config">
          <div className="section-heading">
            <div>
              <h2>Simulation setup</h2>
              <p>Configure the modeled workload</p>
            </div>
          </div>
          <Select
            label="Saved architecture"
            value={architectureId}
            onChange={(event) => setArchitectureId(event.target.value)}
            disabled={isLoading || !architectures.length}
          >
            <option value="">Select an architecture</option>
            {architectures.map((architecture) => (
              <option key={architecture._id} value={architecture._id}>{architecture.name}</option>
            ))}
          </Select>
          <Input label="Incoming requests (req/s)" type="number" min="1" max="10000000" value={inputs.incomingRps} onChange={(event) => updateInput("incomingRps", event.target.value)} />
          <Input label="Duration (seconds)" type="number" min="1" max="86400" step="1" value={inputs.durationSeconds} onChange={(event) => updateInput("durationSeconds", event.target.value)} />
          <div className="form-divider">
            <span>Capacity assumptions</span>
          </div>
          <Input label="Capacity per app instance (req/s)" type="number" min="1" max="1000000" value={inputs.serverCapacityRps} onChange={(event) => updateInput("serverCapacityRps", event.target.value)} />
          <Input label="Instances per app component" type="number" min="1" max="10000" step="1" value={inputs.serverInstances} onChange={(event) => updateInput("serverInstances", event.target.value)} />
          <Input label="Capacity per database (queries/s)" type="number" min="1" max="10000000" value={inputs.databaseCapacityQps} onChange={(event) => updateInput("databaseCapacityQps", event.target.value)} />
          <Input label="Cache hit rate (%)" type="number" min="0" max="100" value={inputs.cacheHitRatePercent} onChange={(event) => updateInput("cacheHitRatePercent", event.target.value)} />
          <Input label="Database queries per request" type="number" min="0.01" max="100" step="0.1" value={inputs.queriesPerRequest} onChange={(event) => updateInput("queriesPerRequest", event.target.value)} />
          <Button className="run-button" onClick={handleRun} disabled={!architectureId || isLoading || isRunning}>
            <Play size={16} />
            {isRunning ? "Running model…" : "Run simulation"}
          </Button>
          <p className="estimate-note">
            A simplified deterministic estimate, not production telemetry. Each run is saved to your history.
          </p>
        </Card>
        <div className="simulation-results">
          {!isLoading && !architectures.length && (
            <Card className="simulation-empty">
              <span><Workflow size={28} /></span>
              <h2>Save an architecture first</h2>
              <p>The capacity model needs a saved design with an application server and database.</p>
            </Card>
          )}
          {isLoading && <Card className="simulation-empty"><p>Loading your saved architectures…</p></Card>}
          {isRunning && (
            <Card className="simulation-loading">
              <span className="loading-ring" />
              <h2>Calculating capacity</h2>
              <p>The backend is evaluating your architecture and assumptions.</p>
            </Card>
          )}
          {!isLoading && architectures.length > 0 && !result && !isRunning && (
            <Card className="simulation-empty">
              <span><BarChart3 size={28} /></span>
              <h2>Ready to model your architecture</h2>
              <p>Results will appear after the backend validates and calculates this workload.</p>
            </Card>
          )}
          {result && !isRunning && (
            <>
              <div className="results-label">
                <Badge tone="blue">Calculated estimate</Badge>
                <span>{history[0] ? new Date(history[0].createdAt).toLocaleString() : "Current run"}</span>
              </div>
              <div className="result-stats">
                <Card>
                  <span className="stat-icon blue">
                    <Zap size={19} />
                  </span>
                  <p>Estimated throughput</p>
                  <strong>{result.throughputRps.toLocaleString()} <small>req/s</small></strong>
                  <span>Requests admitted by the modeled capacities</span>
                </Card>
                <Card>
                  <span className="stat-icon violet">
                    <Clock3 size={19} />
                  </span>
                  <p>Estimated p95 latency</p>
                  <strong>{result.estimatedP95LatencyMs.toLocaleString()} <small>ms</small></strong>
                  <span>Simplified queueing approximation</span>
                </Card>
                <Card>
                  <span className="stat-icon teal">
                    <Gauge size={19} />
                  </span>
                  <p>Peak utilization</p>
                  <strong>{peakUtilization}%</strong>
                  <span>{result.rejectedRequestsRps.toLocaleString()} req/s rejected · {result.cacheHitRatePercent}% cache hit</span>
                </Card>
              </div>
              <Card className="utilization-card">
                <div className="section-heading">
                  <div>
                    <h2>Component utilization</h2>
                    <p>Estimated at peak modeled traffic</p>
                  </div>
                  {result.bottleneck ? <Badge tone="amber"><AlertTriangle size={12} />Bottleneck: {result.bottleneck}</Badge> : <Badge tone="green">No capacity bottleneck</Badge>}
                </div>
                {result.components.map((component) => {
                  const Icon = component.type === "database" ? Database : Server
                  const label = component.type === "database" ? "SQL databases" : "Application servers"
                  return (
                    <div className="util-row" key={component.type}>
                      <span className="util-icon blue"><Icon size={16} /></span>
                      <span className="util-name">{label} × {component.count}</span>
                      <div className="util-bar"><i className={component.utilizationPercent >= 85 ? "amber" : "teal"} style={{ width: `${component.utilizationPercent}%` }} /></div>
                      <strong>{component.utilizationPercent}%</strong>
                    </div>
                  )
                })}
                {result.queueDepthEstimate !== null && <p className="simulation-detail"><Database size={14} /> Estimated queue accumulation: {result.queueDepthEstimate.toLocaleString()} requests over the selected duration.</p>}
              </Card>
              <Card className="bottleneck-card">
                <span className="finding-icon amber">
                  <AlertTriangle size={19} />
                </span>
                <div>
                  <Badge tone="blue">Model assumptions</Badge>
                  <h3>{result.bottleneck ? `${result.bottleneck} limits modeled throughput` : "No component capacity is exceeded"}</h3>
                  <ul>{result.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul>
                </div>
              </Card>
              <Card className="utilization-card">
                <div className="section-heading"><div><h2>Recent runs</h2><p>Persisted simulation history for this design</p></div></div>
                {history.slice(0, 10).map((run) => (
                  <div className="simulation-history-row" key={run._id}>
                    <span><Clock3 size={14} />{new Date(run.createdAt).toLocaleString()}</span>
                    <strong>{run.results.throughputRps.toLocaleString()} req/s</strong>
                    <span>{run.results.bottleneck ?? "No bottleneck"}</span>
                  </div>
                ))}
                {history.length >= 2 && (() => {
                  const runA = history.find((r) => r._id === compareA)
                  const runB = history.find((r) => r._id === compareB)
                  return (
                    <div className="compare-panel" style={{ margin: "12px 18px 0" }}>
                      <div className="compare-selects">
                        <Select label="Run A" value={compareA} onChange={(e) => setCompareA(e.target.value)}>
                          {history.map((run) => (
                            <option key={run._id} value={run._id}>
                              {new Date(run.createdAt).toLocaleTimeString()} · {run.results.throughputRps} req/s
                            </option>
                          ))}
                        </Select>
                        <Select label="Run B" value={compareB} onChange={(e) => setCompareB(e.target.value)}>
                          {history.map((run) => (
                            <option key={run._id} value={run._id}>
                              {new Date(run.createdAt).toLocaleTimeString()} · {run.results.throughputRps} req/s
                            </option>
                          ))}
                        </Select>
                      </div>
                      {runA && runB && (
                        <div className="compare-result">
                          <span>Throughput delta<b>{runA.results.throughputRps - runB.results.throughputRps >= 0 ? "+" : ""}{runA.results.throughputRps - runB.results.throughputRps} req/s</b></span>
                          <span>p95 latency delta<b>{runA.results.estimatedP95LatencyMs - runB.results.estimatedP95LatencyMs >= 0 ? "+" : ""}{runA.results.estimatedP95LatencyMs - runB.results.estimatedP95LatencyMs} ms</b></span>
                          <span>Rejected delta<b>{runA.results.rejectedRequestsRps - runB.results.rejectedRequestsRps >= 0 ? "+" : ""}{runA.results.rejectedRequestsRps - runB.results.rejectedRequestsRps} req/s</b></span>
                          <span>Cache hit delta<b>{runA.results.cacheHitRatePercent - runB.results.cacheHitRatePercent >= 0 ? "+" : ""}{runA.results.cacheHitRatePercent - runB.results.cacheHitRatePercent}%</b></span>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
