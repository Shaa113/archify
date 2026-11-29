import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleX,
  FileCheck2,
  Link2Off,
  Settings2,
  Workflow,
} from "lucide-react"
import type { Page } from "../../App"
import { Badge, Button, Card, PageHeader } from "../../components/ui"

const findings = [
  {
    tone: "red",
    icon: CircleX,
    title: "Database has no failover replica",
    detail: "Primary Database · High availability",
    type: "Error",
  },
  {
    tone: "amber",
    icon: Link2Off,
    title: "Background worker is unreachable",
    detail: "Email Worker · Missing inbound connection",
    type: "Warning",
  },
  {
    tone: "amber",
    icon: Settings2,
    title: "Cache eviction policy not configured",
    detail: "Redis Cache · Configuration",
    type: "Warning",
  },
  {
    tone: "green",
    icon: CheckCircle2,
    title: "All public traffic passes through gateway",
    detail: "API Gateway · Security boundary",
    type: "Passed",
  },
]

export function Validation({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  return (
    <div>
      <PageHeader
        eyebrow="Commerce Platform v2"
        title="Architecture validation"
        description="Structural and configuration checks for your current design."
        actions={
          <Button onClick={() => onNavigate("studio")}>
            <Workflow size={16} />
            Open in Studio
          </Button>
        }
      />
      <Card className="validation-summary">
        <div className="score-ring">
          <strong>82</strong>
          <span>/100</span>
        </div>
        <div>
          <Badge tone="amber">
            <AlertTriangle size={12} />
            Needs attention
          </Badge>
          <h2>Good foundation, with 3 issues to resolve</h2>
          <p>
            Archify completed 24 structural and configuration checks. Fix the
            high-impact issue before simulation.
          </p>
        </div>
        <div className="summary-counts">
          <span>
            <b className="red">1</b> Error
          </span>
          <span>
            <b className="amber">2</b> Warnings
          </span>
          <span>
            <b className="green">21</b> Passed
          </span>
        </div>
      </Card>
      <div className="validation-layout">
        <Card>
          <div className="section-heading">
            <div>
              <h2>Findings</h2>
              <p>Ordered by severity and impact</p>
            </div>
            <Badge>24 checks</Badge>
          </div>
          <div className="finding-list">
            {findings.map(({ icon: Icon, ...finding }) => (
              <button
                className="finding"
                key={finding.title}
                onClick={() => onNavigate("studio")}
              >
                <span className={`finding-icon ${finding.tone}`}>
                  <Icon size={18} />
                </span>
                <span>
                  <strong>{finding.title}</strong>
                  <small>{finding.detail}</small>
                </span>
                <Badge tone={finding.tone as "red" | "amber" | "green"}>
                  {finding.type}
                </Badge>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </Card>
        <Card className="checks-card">
          <div className="section-heading">
            <div>
              <h2>Check coverage</h2>
              <p>Validation categories</p>
            </div>
          </div>
          {[
            ["Connectivity", 100],
            ["Configuration", 86],
            ["Resilience", 65],
            ["Security", 92],
          ].map(([name, value]) => (
            <div className="coverage-row" key={name}>
              <span>
                <strong>{name}</strong>
                <small>{value}% passed</small>
              </span>
              <div>
                <i style={{ width: `${value}%` }} />
              </div>
            </div>
          ))}
          <div className="validation-note">
            <FileCheck2 size={18} />
            <p>
              <strong>Structural validation</strong>
              <span>
                Checks use modeled configuration, not live infrastructure.
              </span>
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
