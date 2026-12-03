import { useEffect, useState } from "react"
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleX,
  Eye,
  Lightbulb,
  Sparkles,
} from "lucide-react"
import { Badge, Button, Drawer } from "../../components/ui"
import { analyzerService, type PreviewChangeResponse } from "../../services/analyzerService"
import { ApiError } from "../../services/apiClient"
import type { AnalyzerFinding, ReviewState } from "./types"

const icons = {
  error: CircleX,
  warning: AlertTriangle,
  passed: CheckCircle2,
  suggestion: Lightbulb,
}

export function AnalyzerDetailPanel({
  analysisId,
  finding,
  reviewState,
  isApplied,
  onClose,
  onReview,
  onDismiss,
  onView,
  onApply,
  onNavigateTarget,
}: {
  analysisId: string
  finding: AnalyzerFinding
  reviewState: ReviewState
  isApplied: boolean
  onClose: () => void
  onReview: () => void
  onDismiss: () => void
  onView: () => void
  onApply: (findingId: string) => Promise<void>
  onNavigateTarget: (target: "simulations" | "studio" | "validation") => void
}) {
  const [preview, setPreview] = useState<PreviewChangeResponse | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [applying, setApplying] = useState(false)
  const [actionError, setActionError] = useState("")

  useEffect(() => {
    setPreview(null)
    setConfirming(false)
    setActionError("")
  }, [finding.id, analysisId])

  const Icon = icons[finding.severity]

  async function handlePreview() {
    setPreviewLoading(true)
    setActionError("")
    try {
      const result = await analyzerService.previewFinding(analysisId, finding.id)
      setPreview(result)
    } catch (cause) {
      setActionError(formatError(cause))
    } finally {
      setPreviewLoading(false)
    }
  }

  async function handleConfirmApply() {
    setApplying(true)
    setActionError("")
    try {
      await onApply(finding.id)
      setConfirming(false)
    } catch (cause) {
      setActionError(formatError(cause))
    } finally {
      setApplying(false)
    }
  }

  const hasSuggestedChange = Boolean(finding.suggestedChange)
  const navAction = finding.action

  return (
    <Drawer title="Finding details" onClose={onClose}>
      <div className="analyzer-detail">
        <div className={`detail-hero ${finding.severity}`}>
          <span>
            <Icon size={22} strokeWidth={1.5} />
          </span>
          <div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Badge>{finding.category}</Badge>
              {isApplied && <Badge tone="green">Applied</Badge>}
            </div>
            <h2>{finding.title}</h2>
            <code>{finding.ruleId}</code>
          </div>
        </div>

        <DetailRow label="Affected components">
          <div className="component-chips">
            {finding.componentIds.length > 0 ? (
              finding.componentIds.map((id) => (
                <Badge tone="blue" key={id}>
                  Component {id}
                </Badge>
              ))
            ) : (
              <span>{finding.affected}</span>
            )}
          </div>
        </DetailRow>

        <DetailRow label="Evidence">{finding.evidence}</DetailRow>
        <DetailRow label="Conditions and assumptions">{finding.assumptions}</DetailRow>
        <DetailRow label="Potential impact">{finding.impact}</DetailRow>
        <DetailRow label="Recommended fix">{finding.recommendation}</DetailRow>
        <DetailRow label="Trade-offs and side effects">{finding.tradeoffs}</DetailRow>

        {finding.path && (
          <DetailRow label="Affected architecture path">
            <code className="path-code">{finding.path}</code>
          </DetailRow>
        )}

        {finding.relatedIds?.length ? (
          <DetailRow label="Related findings">{finding.relatedIds.join(", ")}</DetailRow>
        ) : null}

        {actionError && (
          <div className="settings-alert settings-alert-error" role="alert">
            {actionError}
          </div>
        )}

        {preview && (
          <div className="suggested-preview">
            <Sparkles size={18} strokeWidth={1.5} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <strong>{preview.summary}</strong>
              {preview.diff.addedNodes.length > 0 && (
                <p>
                  Added components:{" "}
                  {preview.diff.addedNodes
                    .map((n) => `${n.data?.label || n.id} (${n.data?.type || "node"})`)
                    .join(", ")}
                </p>
              )}
              {preview.diff.addedEdges.length > 0 && (
                <p>
                  Added connections:{" "}
                  {preview.diff.addedEdges.map((e) => `${e.source} -> ${e.target}`).join(", ")}
                </p>
              )}
              {preview.diff.removedEdges.length > 0 && (
                <p>
                  Removed connections:{" "}
                  {preview.diff.removedEdges.map((e) => `${e.source} -> ${e.target}`).join(", ")}
                </p>
              )}
              {preview.diff.updatedNodes.length > 0 && (
                <p>
                  Updated components:{" "}
                  {preview.diff.updatedNodes.map((n) => n.data?.label || n.id).join(", ")}
                </p>
              )}
            </div>
          </div>
        )}

        {confirming && !isApplied && (
          <div className="suggested-preview" role="region" aria-label="Confirm change">
            <div>
              <strong>Apply this change to your saved architecture?</strong>
              <p style={{ marginTop: 4 }}>
                This updates the saved topology and re-runs validation. You can undo from the Analyzer banner before reloading.
              </p>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <Button onClick={() => void handleConfirmApply()} disabled={applying}>
                  {applying ? "Applying…" : "Confirm apply"}
                </Button>
                <Button variant="secondary" onClick={() => setConfirming(false)} disabled={applying}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="detail-footer">
        <div className="detail-footer-secondary">
          <Button
            variant="secondary"
            onClick={onReview}
            disabled={reviewState === "reviewed"}
          >
            <Eye size={15} strokeWidth={1.5} />
            {reviewState === "reviewed" ? "Reviewed" : "Mark as Reviewed"}
          </Button>
          <Button variant="ghost" onClick={onDismiss}>
            Dismiss
          </Button>
          <Button variant="secondary" onClick={onView}>
            View in Architecture
          </Button>
        </div>

        <div className="detail-footer-primary">
          {hasSuggestedChange && !isApplied && (
            <>
              <Button
                variant="secondary"
                onClick={() => void handlePreview()}
                disabled={previewLoading || applying}
              >
                {previewLoading ? "Previewing…" : "Preview change"}
              </Button>
              <Button
                onClick={() => setConfirming(true)}
                disabled={applying || confirming}
              >
                <Sparkles size={15} strokeWidth={1.5} />
                Apply to architecture
              </Button>
            </>
          )}

          {!hasSuggestedChange && navAction && (
            <Button onClick={() => onNavigateTarget(navAction.target)}>
              {navAction.label}
              <ArrowRight size={15} strokeWidth={1.5} />
            </Button>
          )}
        </div>
      </div>
    </Drawer>
  )
}

function formatError(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.status === 409) {
      return cause.message || "The architecture changed since this analysis ran. Re-run analysis first."
    }
    if (cause.status === 422) {
      return cause.message || "This finding cannot be applied automatically."
    }
    return cause.message
  }
  return cause instanceof Error ? cause.message : "Failed to process suggested change."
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
