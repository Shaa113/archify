import { useState } from "react"
import {
  CheckCircle2,
  Clock3,
  Code2,
  Edit3,
  Filter,
  Plus,
  Route,
  Search,
  Send,
  Trash2,
  WifiOff,
} from "lucide-react"
import {
  Badge,
  Button,
  Card,
  Drawer,
  IconButton,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "../../components/ui"
import { apiRequest, ApiError } from "../../services/apiClient"
import { isApiConfigured } from "../../config/env"
import type { GatewayRoute, RouteMethod } from "../../types"

const demoRoutes: GatewayRoute[] = [
  {
    id: 1,
    method: "GET",
    path: "/health",
    target: "health-service:3000",
    auth: "None",
    rateLimit: 300,
    status: "Active",
  },
  {
    id: 2,
    method: "POST",
    path: "/api/architectures",
    target: "architecture-service:4000",
    auth: "JWT",
    rateLimit: 120,
    status: "Active",
  },
  {
    id: 3,
    method: "GET",
    path: "/api/architectures/:id",
    target: "architecture-service:4000",
    auth: "JWT",
    rateLimit: 300,
    status: "Active",
  },
  {
    id: 4,
    method: "POST",
    path: "/api/simulations",
    target: "simulation-service:5000",
    auth: "API Key",
    rateLimit: 30,
    status: "Draft",
  },
]

type TestState = "idle" | "loading" | "success" | "error"

export function ApiGateway() {
  const [routes, setRoutes] = useState(demoRoutes)
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<GatewayRoute | null | undefined>(
    undefined,
  )
  const [testState, setTestState] = useState<TestState>("idle")
  const [testError, setTestError] = useState("")
  const [testResponse, setTestResponse] = useState("")
  const [testPath, setTestPath] = useState("/health")

  const filtered = routes.filter((route) =>
    `${route.method} ${route.path} ${route.target}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  )

  async function sendRequest() {
    setTestState("loading")
    setTestError("")
    setTestResponse("")
    try {
      const response = await apiRequest<unknown>(testPath)
      setTestResponse(JSON.stringify(response, null, 2))
      setTestState("success")
    } catch (error) {
      setTestState("error")
      setTestError(
        error instanceof ApiError ? error.message : "Request failed.",
      )
    }
  }

  return (
    <div className="gateway-page">
      <PageHeader
        eyebrow="Core infrastructure"
        title="API Gateway"
        description="Configure routes, policies, and test connectivity from one workspace."
        actions={
          <Button onClick={() => setEditing(null)}>
            <Plus size={16} />
            Add route
          </Button>
        }
      />
      {!isApiConfigured && (
        <div className="demo-banner">
          <WifiOff size={18} />
          <div>
            <strong>Demo mode</strong>
            <p>
              Routes below are sample configuration. Connect a backend with
              VITE_API_BASE_URL to send real requests.
            </p>
          </div>
          <Badge tone="amber">Backend offline</Badge>
        </div>
      )}
      <div className="gateway-stats">
        <Card>
          <span className="stat-icon blue">
            <Route size={20} />
          </span>
          <div>
            <p>Configured routes</p>
            <strong>{routes.length}</strong>
            <small>Demo configuration</small>
          </div>
        </Card>
        <Card>
          <span className="stat-icon teal">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p>Active routes</p>
            <strong>
              {routes.filter((route) => route.status === "Active").length}
            </strong>
            <small>Not connectivity tested</small>
          </div>
        </Card>
        <Card>
          <span className="stat-icon violet">
            <Clock3 size={20} />
          </span>
          <div>
            <p>Successful tests</p>
            <strong>0</strong>
            <small>No verified responses</small>
          </div>
        </Card>
      </div>
      <div className="gateway-layout">
        <Card className="routes-card">
          <div className="section-heading">
            <div>
              <h2>Gateway routes</h2>
              <p>Request routing and traffic policies</p>
            </div>
            <div className="table-tools">
              <label className="panel-search">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search routes"
                />
              </label>
              <IconButton label="Filter">
                <Filter size={17} />
              </IconButton>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Route path</th>
                  <th>Target service</th>
                  <th>Auth</th>
                  <th>Rate limit</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((route) => (
                  <tr key={route.id}>
                    <td>
                      <span
                        className={`method method-${route.method.toLowerCase()}`}
                      >
                        {route.method}
                      </span>
                    </td>
                    <td>
                      <code>{route.path}</code>
                    </td>
                    <td>{route.target}</td>
                    <td>{route.auth}</td>
                    <td>{route.rateLimit} / min</td>
                    <td>
                      <Badge
                        tone={route.status === "Active" ? "green" : "neutral"}
                      >
                        {route.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="row-actions">
                        <IconButton
                          label="Edit route"
                          onClick={() => setEditing(route)}
                        >
                          <Edit3 size={15} />
                        </IconButton>
                        <IconButton
                          label="Delete route"
                          onClick={() =>
                            setRoutes((current) =>
                              current.filter((item) => item.id !== route.id),
                            )
                          }
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="api-tester">
          <div className="section-heading">
            <div>
              <h2>Request tester</h2>
              <p>Verify a configured endpoint</p>
            </div>
            <Badge tone="violet">
              <Code2 size={12} />
              REST
            </Badge>
          </div>
          <div className="request-line">
            <select aria-label="HTTP method">
              <option>GET</option>
              <option>POST</option>
              <option>PUT</option>
              <option>DELETE</option>
            </select>
            <input
              value={testPath}
              onChange={(event) => setTestPath(event.target.value)}
            />
            <Button onClick={sendRequest} disabled={testState === "loading"}>
              {testState === "loading" ? "Sending…" : "Send"}
              <Send size={15} />
            </Button>
          </div>
          <div className="tester-tabs">
            <button className="active">
              Headers <Badge>2</Badge>
            </button>
            <button>Body</button>
            <button>Authorization</button>
          </div>
          <div className="header-editor">
            <div>
              <input defaultValue="Content-Type" />
              <input defaultValue="application/json" />
              <IconButton label="Remove header">
                <Trash2 size={14} />
              </IconButton>
            </div>
            <div>
              <input defaultValue="X-Request-ID" />
              <input defaultValue="archify-demo" />
              <IconButton label="Remove header">
                <Trash2 size={14} />
              </IconButton>
            </div>
            <button>+ Add header</button>
          </div>
          <div className="response-panel">
            <div className="response-title">
              <strong>Response</strong>
              {testState === "success" && <Badge tone="green">Connected</Badge>}
              {testState === "error" && <Badge tone="red">Not sent</Badge>}
              <span>
                {testState === "idle"
                  ? "Waiting for request"
                  : testState === "loading"
                    ? "Connecting…"
                    : ""}
              </span>
            </div>
            {testState === "idle" && (
              <div className="response-empty">
                <Send size={22} />
                <p>Send a request to inspect the live response.</p>
              </div>
            )}
            {testState === "error" && (
              <div className="response-error">
                <WifiOff size={20} />
                <strong>Request unavailable</strong>
                <p>{testError}</p>
                <small>No successful response has been fabricated.</small>
              </div>
            )}
            {testState === "success" && <pre>{testResponse}</pre>}
          </div>
        </Card>
      </div>
      {editing !== undefined && (
        <RouteDrawer
          route={editing}
          onClose={() => setEditing(undefined)}
          onSave={(route) => {
            setRoutes((current) =>
              editing
                ? current.map((item) => (item.id === route.id ? route : item))
                : [...current, route],
            )
            setEditing(undefined)
          }}
        />
      )}
    </div>
  )
}

function RouteDrawer({
  route,
  onClose,
  onSave,
}: {
  route: GatewayRoute | null
  onClose: () => void
  onSave: (route: GatewayRoute) => void
}) {
  const [form, setForm] = useState<GatewayRoute>(
    route || {
      id: Date.now(),
      method: "GET",
      path: "",
      target: "",
      auth: "JWT",
      rateLimit: 100,
      status: "Active",
    },
  )
  const [error, setError] = useState("")
  function save() {
    if (!form.path.startsWith("/"))
      return setError("Route path must begin with /")
    if (!form.target.trim()) return setError("Target service is required")
    onSave(form)
  }
  return (
    <Drawer
      title={route ? "Edit route" : "Add gateway route"}
      onClose={onClose}
    >
      <div className="drawer-content">
        <div className="drawer-note">
          <Route size={17} />
          <p>Configure how the gateway forwards and protects this endpoint.</p>
        </div>
        <Select
          label="HTTP method"
          value={form.method}
          onChange={(event) =>
            setForm({ ...form, method: event.target.value as RouteMethod })
          }
        >
          {["GET", "POST", "PUT", "PATCH", "DELETE"].map((method) => (
            <option key={method}>{method}</option>
          ))}
        </Select>
        <Input
          label="Route path"
          placeholder="/api/resource"
          value={form.path}
          error={error && !form.path.startsWith("/") ? error : ""}
          onChange={(event) => {
            setError("")
            setForm({ ...form, path: event.target.value })
          }}
        />
        <Input
          label="Target service URL"
          placeholder="http://service:3000"
          value={form.target}
          error={error && !form.target ? error : ""}
          onChange={(event) => {
            setError("")
            setForm({ ...form, target: event.target.value })
          }}
        />
        <Select
          label="Authentication"
          value={form.auth}
          onChange={(event) => setForm({ ...form, auth: event.target.value })}
        >
          <option>JWT</option>
          <option>API Key</option>
          <option>None</option>
        </Select>
        <Input
          label="Rate limit (requests / minute)"
          type="number"
          value={form.rateLimit}
          onChange={(event) =>
            setForm({ ...form, rateLimit: Number(event.target.value) })
          }
        />
        <Select
          label="Status"
          value={form.status}
          onChange={(event) =>
            setForm({
              ...form,
              status: event.target.value as "Active" | "Draft",
            })
          }
        >
          <option>Active</option>
          <option>Draft</option>
        </Select>
      </div>
      <div className="drawer-footer">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>Save route</Button>
      </div>
    </Drawer>
  )
}
