import { useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  CircleX,
  Eye,
  Lightbulb,
  Sparkles,
} from "lucide-react"
import { Badge, Button, Drawer } from "../../components/ui"
import type { AnalyzerFinding, ReviewState } from "./types"

const icons = {
  error: CircleX,
  warning: AlertTriangle,
  passed: CheckCircle2,
  suggestion: Lightbulb,
}

export function AnalyzerDetailPanel({
  finding,
  reviewState,
  onClose,
  onReview,
  onDismiss,
  onView,
}: {
  finding: AnalyzerFinding
  reviewState: ReviewState
  onClose: () => void
  onReview: () => void
  onDismiss: () => void
  onView: () => void
}) {
  const [previewing, setPreviewing] = useState(false)
  const Icon = icons[finding.severity]
  return (
    <Drawer title="Finding details" onClose={onClose}>
      <div className="analyzer-detail">
        <div className={`detail-hero ${finding.severity}`}>
          <span>
            <Icon size={22} />
          </span>
          <div>
            <Badge>{finding.category}</Badge>
            <h2>{finding.title}</h2>
            <code>{finding.ruleId}</code>
          </div>
        </div>
        <DetailRow label="Affected components">
          <div className="component-chips">
            {finding.componentIds.map((id) => (
              <Badge tone="blue" key={id}>
                Component {id}
              </Badge>
            ))}
          </div>
        </DetailRow>
        <DetailRow label="Evidence">{finding.evidence}</DetailRow>
        <DetailRow label="Conditions and assumptions">
          {finding.assumptions}
        </DetailRow>
        <DetailRow label="Potential impact">{finding.impact}</DetailRow>
        <DetailRow label="Recommended fix">{finding.recommendation}</DetailRow>
        <DetailRow label="Trade-offs and side effects">
          {finding.tradeoffs}
        </DetailRow>
        {finding.path && (
          <DetailRow label="Affected architecture path">
            <code className="path-code">{finding.path}</code>
          </DetailRow>
        )}
        {finding.relatedIds?.length && (
          <DetailRow label="Related findings">
            {finding.relatedIds.join(", ")}
          </DetailRow>
        )}
        {previewing && (
          <div className="suggested-preview">
            <Sparkles size={17} />
            <div>
              <strong>Proposed change preview</strong>
              <p>
                Add a reviewed connection or redundancy configuration. This is a
                preview only; the architecture has not been modified.
              </p>
            </div>
          </div>
        )}
      </div>
      <div className="detail-footer">
        <div>
          <Button
            variant="secondary"
            onClick={onReview}
            disabled={reviewState === "reviewed"}
          >
            <Eye size={15} />
            {reviewState === "reviewed" ? "Reviewed" : "Mark as Reviewed"}
          </Button>
          <Button variant="ghost" onClick={onDismiss}>
            Dismiss
          </Button>
        </div>
        <Button onClick={() => setPreviewing(true)}>
          <Sparkles size={15} />
          Apply Suggested Change
        </Button>
        <Button variant="secondary" onClick={onView}>
          View in Architecture
        </Button>
      </div>
    </Drawer>
  )
}

function DetailRow({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="detail-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  )
}
