import { useEffect, useState } from "react"
import { Check, Clock3, Pencil, Plus, Trash2, Workflow, X } from "lucide-react"
import { Badge, Button, Card, IconButton, PageHeader } from "../../components/ui"
import {
  deleteArchitecture,
  listArchitectures,
  renameArchitecture,
  type ArchitectureSummary,
} from "../../services/architectureService"

export function ArchitectureList({
  onOpen,
  onCreate,
}: {
  onOpen: (id: string) => void
  onCreate: () => void
}) {
  const [architectures, setArchitectures] = useState<ArchitectureSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState("")
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listArchitectures()
      .then((items) => {
        if (active) setArchitectures(items)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load architectures.")
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleRename(id: string) {
    const trimmed = editingName.trim()
    if (!trimmed) {
      setError("Architecture name cannot be empty.")
      return
    }
    setBusyId(id)
    setError("")
    try {
      const updated = await renameArchitecture(id, trimmed)
      setArchitectures((current) =>
        current.map((item) =>
          item._id === id
            ? { ...item, name: updated.name, updatedAt: updated.updatedAt }
            : item,
        ),
      )
      setEditingId(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not rename architecture.")
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id)
    setError("")
    try {
      await deleteArchitecture(id)
      setArchitectures((current) => current.filter((item) => item._id !== id))
      setConfirmDeleteId(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete architecture.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="My Architectures"
        description="Your saved system designs, stored in your Archify account."
        actions={
          <Button onClick={onCreate}>
            <Plus size={16} />
            New architecture
          </Button>
        }
      />
      {error && <p role="alert" className="settings-alert settings-alert-error">{error}</p>}
      <Card>
        {isLoading ? (
          <div className="empty-state"><p>Loading saved architectures…</p></div>
        ) : architectures.length ? (
          <div className="project-list">
            {architectures.map((architecture) => {
              const isEditing = editingId === architecture._id
              const isConfirmingDelete = confirmDeleteId === architecture._id
              const isBusy = busyId === architecture._id

              return (
                <div
                  className="project-row"
                  key={architecture._id}
                  style={{ gridTemplateColumns: "40px 1fr auto auto auto" }}
                >
                  <span className="project-icon teal"><Workflow size={19} /></span>

                  {isEditing ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input
                        className="input"
                        aria-label="Rename architecture"
                        value={editingName}
                        disabled={isBusy}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleRename(architecture._id)
                          if (e.key === "Escape") setEditingId(null)
                        }}
                      />
                      <IconButton
                        label="Save name"
                        disabled={isBusy}
                        onClick={() => void handleRename(architecture._id)}
                      >
                        <Check size={15} />
                      </IconButton>
                      <IconButton
                        label="Cancel rename"
                        disabled={isBusy}
                        onClick={() => setEditingId(null)}
                      >
                        <X size={15} />
                      </IconButton>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="project-name"
                      style={{ border: 0, background: "transparent", padding: 0, textAlign: "left" }}
                      onClick={() => onOpen(architecture._id)}
                    >
                      <strong>{architecture.name}</strong>
                      <small>
                        {architecture.nodeCount} components · {architecture.description || "Architecture design"}
                      </small>
                    </button>
                  )}

                  <Badge>Saved</Badge>

                  <span className="updated">
                    <Clock3 size={13} />
                    {new Date(architecture.updatedAt).toLocaleString()}
                  </span>

                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {isConfirmingDelete ? (
                      <>
                        <Button
                          variant="danger"
                          disabled={isBusy}
                          onClick={() => void handleDelete(architecture._id)}
                        >
                          {isBusy ? "Deleting…" : "Confirm"}
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() => onOpen(architecture._id)}
                        >
                          Open
                        </Button>
                        <IconButton
                          label="Rename architecture"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingId(architecture._id)
                            setEditingName(architecture.name)
                            setConfirmDeleteId(null)
                          }}
                        >
                          <Pencil size={15} />
                        </IconButton>
                        <IconButton
                          label="Delete architecture"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmDeleteId(architecture._id)
                            setEditingId(null)
                          }}
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon"><Workflow size={24} /></span>
            <h2>No saved architectures</h2>
            <p>Create a design in the studio, then save it to see it here.</p>
            <Button onClick={onCreate}><Plus size={16} />Create architecture</Button>
          </div>
        )}
      </Card>
    </div>
  )
}
