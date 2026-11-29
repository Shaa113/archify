import { useEffect, useState, type FormEvent } from "react"
import { Clock3, Sparkles } from "lucide-react"
import { ApiError, apiRequest } from "../../services/apiClient"
import { Badge, Button, Card, Input, Textarea } from "../../components/ui"
import "./generation.css"

interface BlueprintRecord {
  _id: string
  projectName: string
  description: string
  version: number
  createdAt: string
  architecture?: unknown
}

interface GenerationResponse {
  message: string
  data: BlueprintRecord
}

export function BlueprintGenerator() {
  const [projectName, setProjectName] = useState("")
  const [description, setDescription] = useState("")
  const [targetUsers, setTargetUsers] = useState("")
  const [preferredTechStack, setPreferredTechStack] = useState("")
  const [savedBlueprints, setSavedBlueprints] = useState<BlueprintRecord[]>([])
  const [selectedBlueprint, setSelectedBlueprint] = useState<BlueprintRecord | null>(null)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingList, setIsLoadingList] = useState(true)

  useEffect(() => {
    let active = true
    apiRequest<{ blueprints: BlueprintRecord[] }>("/api/ai/blueprints")
      .then((res) => {
        if (active) setSavedBlueprints(res.blueprints)
      })
      .catch(() => {
        // Silent fallback when list cannot load initially
      })
      .finally(() => {
        if (active) setIsLoadingList(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const response = await apiRequest<GenerationResponse>(
        "/api/ai/requirements",
        {
          method: "POST",
          body: JSON.stringify({
            projectName,
            description,
            targetUsers,
            preferredTechStack,
          }),
        },
      )
      setSelectedBlueprint(response.data)
      setSavedBlueprints((current) => [response.data, ...current])
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Blueprint generation failed.",
      )
    } finally {
      setIsLoading(false)
    }
  }

  async function openBlueprint(id: string) {
    setError("")
    try {
      const res = await apiRequest<{ blueprint: BlueprintRecord }>(`/api/ai/blueprints/${id}`)
      setSelectedBlueprint(res.blueprint)
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load blueprint.")
    }
  }

  return (
    <Card className="blueprint-generator">
      <div className="section-heading">
        <div>
          <h2>Generate an architecture blueprint</h2>
          <p>Describe your project and let Archify create a versioned technical starting point.</p>
        </div>
        <Sparkles size={20} aria-hidden="true" />
      </div>
      <form className="blueprint-form" onSubmit={generate}>
        <Input
          label="Project name"
          value={projectName}
          required
          onChange={(event) => setProjectName(event.target.value)}
        />
        <Textarea
          label="What are you building?"
          value={description}
          required
          rows={3}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Input
          label="Target users (optional)"
          value={targetUsers}
          onChange={(event) => setTargetUsers(event.target.value)}
        />
        <Input
          label="Preferred technology stack (optional)"
          value={preferredTechStack}
          onChange={(event) => setPreferredTechStack(event.target.value)}
        />
        <Button type="submit" disabled={isLoading}>
          <Sparkles size={15} />
          {isLoading ? "Generating…" : "Generate blueprint"}
        </Button>
      </form>
      {error && <p className="blueprint-error" role="alert">{error}</p>}

      {!isLoadingList && savedBlueprints.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <strong style={{ fontSize: 11, display: "block", marginBottom: 6 }}>
            Saved blueprints ({savedBlueprints.length})
          </strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {savedBlueprints.slice(0, 8).map((bp) => (
              <button
                key={bp._id}
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 30, padding: "0 10px" }}
                onClick={() => void openBlueprint(bp._id)}
              >
                {bp.projectName}
                <Badge tone="violet">v{bp.version}</Badge>
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedBlueprint && (
        <div className="blueprint-result" aria-live="polite">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <strong>{selectedBlueprint.projectName} · Version {selectedBlueprint.version}</strong>
            <span style={{ fontSize: 10, color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Clock3 size={12} />
              {new Date(selectedBlueprint.createdAt).toLocaleString()}
            </span>
          </div>
          <pre>{JSON.stringify(selectedBlueprint.architecture, null, 2)}</pre>
        </div>
      )}
    </Card>
  )
}
