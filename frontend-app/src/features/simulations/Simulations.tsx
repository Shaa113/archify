import { useState } from "react"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock3,
  Database,
  Gauge,
  Play,
  Server,
  Zap,
  type LucideIcon,
} from "lucide-react"

type UtilRow = [string, number, string, LucideIcon]
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
} from "../../components/ui"

export function Simulations() {
  const [hasRun, setHasRun] = useState(false)
  const [running, setRunning] = useState(false)
  function run() {
    setRunning(true)
    setHasRun(false)
    window.setTimeout(() => {
      setRunning(false)
      setHasRun(true)
    }, 900)
  }
  return (
    <div>
      <PageHeader
        eyebrow="Commerce Platform v2"
        title="Workload simulation"
        description="Model traffic patterns and identify likely capacity constraints."
        actions={<Badge tone="violet">Estimated model</Badge>}
      />
      <div className="simulation-layout">
        <Card className="simulation-config">
          <div className="section-heading">
            <div>
              <h2>Simulation setup</h2>
              <p>Configure the modeled workload</p>
            </div>
          </div>
          <Input
            label="Incoming requests / second"
            type="number"
            defaultValue="2500"
          />
          <Input label="Duration (minutes)" type="number" defaultValue="15" />
          <Select label="Traffic pattern" defaultValue="Ramp up">
            <option>Ramp up</option>
            <option>Constant</option>
            <option>Spike</option>
            <option>Daily curve</option>
          </Select>
          <div className="form-divider">
            <span>Capacity assumptions</span>
          </div>
          <Input
            label="Application server capacity (RPS)"
            type="number"
            defaultValue="800"
          />
          <Input
            label="Database query capacity / sec"
            type="number"
            defaultValue="1800"
          />
          <Input label="Cache hit rate (%)" type="number" defaultValue="85" />
          <Button className="run-button" onClick={run} disabled={running}>
            <Play size={16} />
            {running ? "Running model…" : "Run simulation"}
          </Button>
          <p className="estimate-note">
            Results are estimates derived from your configured assumptions. They
            are not production telemetry.
          </p>
        </Card>
        <div className="simulation-results">
          {!hasRun && !running && (
            <Card className="simulation-empty">
              <span>
                <BarChart3 size={28} />
              </span>
              <h2>Ready to model your architecture</h2>
              <p>
                Configure a workload and run the simulation to estimate
                throughput, latency, and utilization.
              </p>
            </Card>
          )}
          {running && (
            <Card className="simulation-loading">
              <span className="loading-ring" />
              <h2>Modeling traffic flow</h2>
              <p>Calculating capacity across 5 connected components…</p>
            </Card>
          )}
          {hasRun && (
            <>
              <div className="results-label">
                <Badge tone="violet">Modeled estimate</Badge>
                <span>Based on configuration · just now</span>
              </div>
              <div className="result-stats">
                <Card>
                  <span className="stat-icon blue">
                    <Zap size={19} />
                  </span>
                  <p>Est. throughput</p>
                  <strong>
                    2,340 <small>req/s</small>
                  </strong>
                  <span className="metric-change">+18% vs. baseline</span>
                </Card>
                <Card>
                  <span className="stat-icon violet">
                    <Clock3 size={19} />
                  </span>
                  <p>Est. p95 latency</p>
                  <strong>
                    184 <small>ms</small>
                  </strong>
                  <span>Target: under 200ms</span>
                </Card>
                <Card>
                  <span className="stat-icon teal">
                    <Gauge size={19} />
                  </span>
                  <p>Peak utilization</p>
                  <strong>91%</strong>
                  <span className="warning-text">Database near capacity</span>
                </Card>
              </div>
              <Card className="utilization-card">
                <div className="section-heading">
                  <div>
                    <h2>Component utilization</h2>
                    <p>Estimated at peak modeled traffic</p>
                  </div>
                  <Badge tone="amber">
                    <AlertTriangle size={12} />1 bottleneck
                  </Badge>
                </div>
                {(
                  [
                    ["API Gateway", 62, "blue", Server],
                    ["Application servers", 78, "violet", Activity],
                    ["Redis cache", 44, "teal", Zap],
                    ["Primary database", 91, "amber", Database],
                  ] as UtilRow[]
                ).map(([name, value, color, Icon]) => (
                  <div className="util-row" key={String(name)}>
                    <span className={`util-icon ${color}`}>
                      <Icon size={16} />
                    </span>
                    <span className="util-name">{name}</span>
                    <div className="util-bar">
                      <i
                        className={String(color)}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                    <strong>{value}%</strong>
                  </div>
                ))}
              </Card>
              <Card className="bottleneck-card">
                <span className="finding-icon amber">
                  <AlertTriangle size={19} />
                </span>
                <div>
                  <Badge tone="amber">Estimated bottleneck</Badge>
                  <h3>Primary database approaches saturation</h3>
                  <p>
                    At ~2,500 requests/sec, modeled utilization reaches 91%.
                    Consider a read replica or increasing cache hit rate to
                    reduce query load.
                  </p>
                </div>
                <Button variant="secondary">
                  Compare design <ArrowRight size={15} />
                </Button>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
