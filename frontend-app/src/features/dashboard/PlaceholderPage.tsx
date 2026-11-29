import { ArrowRight, Boxes, Plus } from "lucide-react"
import { Button, Card, PageHeader } from "../../components/ui"

export function PlaceholderPage({
  title,
  description,
  action,
  onAction,
}: {
  title: string
  description: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          action && (
            <Button onClick={onAction}>
              <Plus size={16} />
              {action}
            </Button>
          )
        }
      />
      <Card className="empty-state">
        <span className="empty-icon">
          <Boxes size={26} />
        </span>
        <h2>Your workspace is ready</h2>
        <p>
          Create an architecture or choose a template to start modeling your
          system.
        </p>
        {onAction && (
          <Button variant="secondary" onClick={onAction}>
            Get started <ArrowRight size={16} />
          </Button>
        )}
      </Card>
    </div>
  )
}
