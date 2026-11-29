import { useState, type FormEvent } from "react"
import { Sparkles } from "lucide-react"
import { ApiError, apiRequest } from "../../services/apiClient"
import { Button, Card, Input, Textarea } from "../../components/ui"
import "./generation.css"

interface GenerationResponse {
  message: string
  data: {
    projectName: string
    version: number
    architecture: unknown
  }
}

export function BlueprintGenerator() {
  const [projectName, setProjectName] = useState("")
  const [description, setDescription] = useState("")
  const [targetUsers, setTargetUsers] = useState("")
  const [preferredTechStack, setPreferredTechStack] = useState("")
  const [result, setResult] = useState<GenerationResponse | null>(null)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsLoading(true)
    setError("")
    setResult(null)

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
      setResult(response)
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

  return (
    <Card className="blueprint-generator">
      <div className="section-heading">
        <div>
          <h2>Generate an architecture blueprint</h2>
          <p>Describe your project and let Archify create a technical starting point.</p>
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
      {result && (
        <div className="blueprint-result" aria-live="polite">
          <strong>{result.data.projectName} · Version {result.data.version}</strong>
          <pre>{JSON.stringify(result.data.architecture, null, 2)}</pre>
        </div>
      )}
    </Card>
  )
}
