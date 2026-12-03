import { useEffect, useState } from "react"
import { CheckCircle2, Code2, RefreshCw, Route, Search, Send, Server, WifiOff } from "lucide-react"
import { Badge, Button, Card, PageHeader, Textarea } from "../../components/ui"
import { apiRequest, ApiError } from "../../services/apiClient"
import type { RouteMethod } from "../../types"

interface ServiceInfo {
  name: string
  port: number
  prefix: string
  role: string
}

interface ReadyCheck {
  name: string
  ok: boolean
  status: number
}

interface CatalogRoute {
  method: RouteMethod
  path: string
  service?: string
  targetPort?: number
  authRequired: boolean
  rateLimit: string
  description: string
}

type TestState = "idle" | "loading" | "success" | "error"

export function ApiGateway() {
  const [services, setServices] = useState<ServiceInfo[]>([])
  const [readyChecks, setReadyChecks] = useState<ReadyCheck[]>([])
  const [gatewayOk, setGatewayOk] = useState<boolean | null>(null)
  const [routes, setRoutes] = useState<CatalogRoute[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [query, setQuery] = useState("")
  const [testMethod, setTestMethod] = useState<RouteMethod>("GET")
  const [testPath, setTestPath] = useState("/ready")
  const [testBody, setTestBody] = useState("")
  const [testState, setTestState] = useState<TestState>("idle")
  const [testError, setTestError] = useState("")
  const [testResponse, setTestResponse] = useState("")

  async function loadGatewayStatus() {
    setLoadError("")
    try {
      const [meta, ready] = await Promise.all([
        apiRequest<{ services?: ServiceInfo[]; routes: CatalogRoute[] }>("/api/meta/routes"),
        apiRequest<{ status: string; services?: ReadyCheck[] }>("/ready").catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 503) {
            return { status: "error", services: [] as ReadyCheck[] }
          }
          throw err
        }),
      ])
      setServices(meta.services ?? [])
      setRoutes(meta.routes)
      setReadyChecks(ready.services ?? [])
      setGatewayOk(ready.status === "success")
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not load API gateway status.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadGatewayStatus()
  }, [])

  const filtered = routes.filter((route) =>
    `${route.method} ${route.path} ${route.service ?? ""} ${route.description}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  )

  async function sendRequest() {
    setTestState("loading")
    setTestError("")
    setTestResponse("")
    try {
      const options: RequestInit = { method: testMethod }
      if (testMethod !== "GET" && testBody.trim()) {
        options.body = testBody
      }
      const response = await apiRequest<unknown>(testPath, options)
      setTestResponse(JSON.stringify(response, null, 2))
      setTestState("success")
    } catch (error) {
      setTestState("error")
      setTestError(error instanceof ApiError ? error.message : "Request failed.")
    }
  }

  return (
    <div className="gateway-page">
      <PageHeader
        eyebrow="Microservices Edge (:8080)"
        title="API Gateway & Service Topology"
        description="Live routing catalog (/api/meta/routes) and downstream readiness (/ready) from api-gateway."
        actions={
          <Button variant="secondary" onClick={() => void loadGatewayStatus()}>
            <RefreshCw size={15} />
            Refresh health
          </Button>
        }
      />

      {loadError && <p role="alert" className="settings-alert settings-alert-error">{loadError}</p>}

      {services.length > 0 && (
        <div className="gateway-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          {services.map((svc) => {
            const check = readyChecks.find((c) => c.name === svc.name)
            const isHealthy = svc.name === "api-gateway" ? gatewayOk === true : Boolean(check?.ok)
            return (
              <Card key={svc.name}>
                <span className={`stat-icon ${isHealthy ? "teal" : "blue"}`}>
                  <Server size={18} />
                </span>
                <div>
                  <p>{svc.name} (:{svc.port})</p>
                  <Badge tone={isHealthy ? "green" : "red"}>
                    {isHealthy ? "Healthy" : "Unreachable"}
                  </Badge>
                  <small style={{ display: "block", marginTop: 4 }}>{svc.prefix}</small>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <div className="gateway-layout">
        <Card className="routes-card">
          <div className="section-heading">
            <div>
              <h2>Gateway route table ({routes.length})</h2>
              <p>Click any row to load it into the request tester</p>
            </div>
            <div className="table-tools">
              <label className="panel-search">
                <Search size={14} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter path, method, or service"
                />
              </label>
            </div>
          </div>
          <div className="table-wrap">
            {isLoading ? (
              <div className="empty-state" style={{ minHeight: 200 }}><p>Loading route catalog…</p></div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>Path</th>
                    <th>Target Service</th>
                    <th>Auth</th>
                    <th>Rate Limit</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((route) => (
                    <tr
                      key={`${route.method}-${route.path}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setTestMethod(route.method)
                        setTestPath(route.path)
                      }}
                    >
                      <td>
                        <span className={`method method-${route.method.toLowerCase()}`}>
                          {route.method}
                        </span>
                      </td>
                      <td><code>{route.path}</code></td>
                      <td>
                        {route.service ?? "api-gateway"}
                        {route.targetPort ? `:${route.targetPort}` : ""}
                      </td>
                      <td>
                        <Badge tone={route.authRequired ? "violet" : "green"}>
                          {route.authRequired ? "Cookie JWT" : "Public"}
                        </Badge>
                      </td>
                      <td>{route.rateLimit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        <Card className="api-tester">
          <div className="section-heading">
            <div>
              <h2>Live endpoint tester</h2>
              <p>Sends real HTTP requests with credentials: "include"</p>
            </div>
            <Route size={18} />
          </div>
          <div className="request-line">
            <select
              aria-label="HTTP Method"
              value={testMethod}
              onChange={(e) => setTestMethod(e.target.value as RouteMethod)}
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PATCH">PATCH</option>
              <option value="DELETE">DELETE</option>
            </select>
            <input
              aria-label="Request Path"
              value={testPath}
              onChange={(e) => setTestPath(e.target.value)}
              placeholder="/ready or /api/architectures"
            />
            <Button onClick={() => void sendRequest()} disabled={testState === "loading"}>
              <Send size={14} />
              {testState === "loading" ? "Sending…" : "Send"}
            </Button>
          </div>
          {testMethod !== "GET" && (
            <div style={{ padding: "0 14px 10px" }}>
              <Textarea
                label="JSON Request Body (optional)"
                rows={4}
                value={testBody}
                onChange={(e) => setTestBody(e.target.value)}
                placeholder='{"key": "value"}'
              />
            </div>
          )}
          <div className="response-panel">
            <div className="response-title">
              {testState === "success" && <CheckCircle2 size={15} color="var(--color-success)" />}
              {testState === "error" && <WifiOff size={15} color="var(--color-error)" />}
              <strong>Response</strong>
              <span>{testState.toUpperCase()}</span>
            </div>
            {testState === "idle" && (
              <div className="response-empty">
                <Code2 size={20} />
                <p>Select an endpoint or enter a path and click Send.</p>
              </div>
            )}
            {testState === "error" && (
              <div className="response-error">
                <WifiOff size={20} />
                <strong>Request failed</strong>
                <small>{testError}</small>
              </div>
            )}
            {testState === "success" && <pre>{testResponse}</pre>}
          </div>
        </Card>
      </div>
    </div>
  )
}
