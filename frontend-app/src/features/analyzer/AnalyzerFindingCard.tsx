import { useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleX,
  ExternalLink,
  Lightbulb,
} from "lucide-react"
import { Badge, Button } from "../../components/ui"
import type { AnalyzerFinding, ReviewState } from "./types"

const icons = {
  error: CircleX,
  warning: AlertTriangle,
  passed: CheckCircle2,
  suggestion: Lightbulb,
}

const tones = {
  error: "red",
  warning: "amber",
  passed: "green",
  suggestion: "violet",
} as const

export function AnalyzerFindingCard({
  finding,
  reviewState,
  onOpen,
  onView,
}: {
  finding: AnalyzerFinding
  reviewState: ReviewState
  onOpen: () => void
  onView: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const Icon = icons[finding.severity]
  return (
    <article
      className={`analyzer-finding-card severity-${finding.severity} ${
        reviewState === "dismissed" ? "is-dismissed" : ""
      }`}
    >
      <div className="finding-card-main">
        <span className={`analyzer-severity ${finding.severity}`}>
          <Icon size={19} />
        </span>
        <div className="finding-card-copy">
          <div className="finding-meta">
            <Badge tone={tones[finding.severity]}>{finding.severity}</Badge>
            <code>{finding.ruleId}</code>
            <span>{finding.category}</span>
            {reviewState !== "open" && <Badge>{reviewState}</Badge>}
          </div>
          <h3>{finding.title}</h3>
          <p>{finding.explanation}</p>
          <div className="affected-component">
            Affected: <strong>{finding.affected}</strong>
            <span>{finding.componentIds.join(", ")}</span>
          </div>
        </div>
        <div className="finding-card-actions">
          <Button variant="secondary" onClick={onView}>
            <ExternalLink size={14} />
            View in Architecture
          </Button>
          <Button variant="ghost" onClick={onOpen}>
            Open details
          </Button>
        </div>
      </div>
      <button
        className="finding-expand"
        onClick={() => setExpanded((current) => !current)}
      >
        {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        {expanded ? "Hide technical details" : "Show technical details"}
      </button>
      {expanded && (
        <div className="finding-technical">
          <div>
            <span>Why it matters</span>
            <p>{finding.whyItMatters}</p>
          </div>
          <div>
            <span>Recommended fix</span>
            <p>{finding.recommendation}</p>
          </div>
          <div>
            <span>Evidence</span>
            <p>{finding.evidence}</p>
          </div>
        </div>
      )}
    </article>
  )
}
