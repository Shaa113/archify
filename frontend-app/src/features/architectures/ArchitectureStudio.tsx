import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react"
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type NodeProps,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import {
  Activity,
  Box,
  Check,
  ChevronLeft,
  Cloud,
  Database,
  Gauge,
  Route,
  HardDrive,
  Layers3,
  MessageSquare,
  Network,
  Play,
  Redo2,
  Save,
  ScanSearch,
  Search,
  Server,
  Settings2,
  Trash2,
  Undo2,
  UserRound,
  Zap,
} from "lucide-react"
import type { Page } from "../../App"
import { Badge, Button, IconButton, Input, Select } from "../../components/ui"
import type { ArchitectureComponentType } from "../../types"
import type { AnalyzerFinding } from "../analyzer/types"
import {
  deleteArchitecture,
  getArchitecture,
  saveArchitecture,
} from "../../services/architectureService"
import type { ArchitectureStarter } from "../problems/problemTypes"

type ArchitectureNodeData = {
  label: string
  type: ArchitectureComponentType
  summary: string
  color: string
  analysisSeverity?: string
}

const library = [
  {
    category: "Entry",
    items: [["Client", "client", UserRound]],
  },
  {
    category: "Networking",
    items: [
      ["DNS", "dns", Network],
      ["CDN", "cdn", Cloud],
      ["API Gateway", "apiGateway", Route],
      ["Rate Limiter", "rateLimiter", Gauge],
      ["Load Balancer", "loadBalancer", Layers3],
    ],
  },
  {
    category: "Compute",
    items: [
      ["Application Server", "appServer", Server],
      ["Background Worker", "worker", Zap],
    ],
  },
  {
    category: "Storage",
    items: [
      ["Redis Cache", "redis", Box],
      ["SQL Database", "database", Database],
      ["NoSQL Database", "nosql", Database],
      ["Object Storage", "objectStorage", HardDrive],
    ],
  },
  {
    category: "Messaging",
    items: [
      ["Kafka", "kafka", Activity],
      ["Message Queue", "queue", MessageSquare],
    ],
  },
] as const

const colors: Record<string, string> = {
  Entry: "blue",
  Networking: "blue",
  Compute: "violet",
  Storage: "teal",
  Messaging: "amber",
}
const summaries: Record<ArchitectureComponentType, string> = {
  client: "Web or mobile client",
  dns: "Geo routing",
  cdn: "Global edge cache",
  apiGateway: "JWT · 1,000 rpm",
  rateLimiter: "Token bucket",
  loadBalancer: "Round robin",
  appServer: "4 instances · 2 vCPU",
  worker: "Concurrency 10",
  redis: "8 GB · 85% hit",
  database: "PostgreSQL · 500 GB",
  nosql: "Document store · partitioned",
  objectStorage: "Standard tier",
  kafka: "3 brokers",
  queue: "At-least-once",
  monitoring: "Metrics enabled",
  logging: "30 day retention",
}

const configDefaults: Partial<Record<ArchitectureComponentType, Record<string, string | number>>> = {
  apiGateway: { routePath: "/api/*", method: "ANY", targetUrl: "http://app-service:3000", authentication: "JWT", rateLimit: 1000 },
  appServer: { instances: 4, capacityRps: 800, vCpu: 2, memoryGb: 4 },
  database: { capacityQps: 1800, capacityGb: 500, maxConnections: 200 },
  nosql: { capacityQps: 2500, capacityGb: 500, maxConnections: 500 },
  redis: { cacheHitRatePercent: 85, capacityGb: 8, maxConnections: 200 },
  queue: { maxDepth: 100000, delivery: "At-least-once" },
  kafka: { brokers: 3, partitions: 6 },
}

const getDefaultConfig = (type: ArchitectureComponentType) => ({
  ...(configDefaults[type] ?? {}),
})

function ArchifyNode({ data, selected }: NodeProps) {
  const node = data as ArchitectureNodeData
  const Icon =
    node.type === "database" || node.type === "nosql"
      ? Database
      : node.type === "client"
        ? UserRound
      : node.type === "redis"
        ? Box
        : node.type === "appServer"
          ? Server
          : node.type === "apiGateway"
            ? Route
            : Network
  return (
    <div
      className={`architecture-node node-${node.color} ${
        selected ? "selected" : ""
      } ${node.analysisSeverity ? `analysis-${node.analysisSeverity}` : ""}`}
    >
      <Handle type="target" position={Position.Left} />
      <div className="node-icon">
        <Icon size={18} />
      </div>
      <div>
        <strong>{node.label}</strong>
        <span>{node.summary}</span>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

function StudioCanvas({
  onNavigate,
  analysisFinding,
  onClearFinding,
  architectureId,
  onArchitectureSaved,
  starter,
}: {
  onNavigate: (page: Page) => void
  analysisFinding: AnalyzerFinding | null
  onClearFinding: () => void
  architectureId: string | null
  onArchitectureSaved: (id: string) => void
  starter: ArchitectureStarter | null
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<any>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<any>([])
  const [query, setQuery] = useState("")
  const [saved, setSaved] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmAction, setConfirmAction] = useState<"clear" | "delete" | null>(null)
  const [name, setName] = useState("Untitled architecture")
  const [description, setDescription] = useState("")
  const [loadError, setLoadError] = useState("")
  const [isLoading, setIsLoading] = useState(Boolean(architectureId))
  const { screenToFlowPosition, setCenter } = useReactFlow()
  const [showOverlay, setShowOverlay] = useState(Boolean(analysisFinding))
  const selected = nodes.find((node) => node.selected)
  const nodeTypes = useMemo(() => ({ archify: ArchifyNode }), [])
  const nodesRef = useRef<any[]>(nodes)
  const edgesRef = useRef<any[]>(edges)
  const historyRef = useRef<{ past: { nodes: any[]; edges: any[]; fingerprint: string }[]; future: { nodes: any[]; edges: any[]; fingerprint: string }[] }>({ past: [], future: [] })
  const [historyVersion, setHistoryVersion] = useState(0)
  const isDraggingNode = useRef(false)
  const isApplyingHistory = useRef(false)
  nodesRef.current = nodes
  edgesRef.current = edges

  function recordHistory() {
    const graph = { nodes: nodesRef.current, edges: edgesRef.current }
    const fingerprint = JSON.stringify(graph)
    const history = historyRef.current
    if (history.past.at(-1)?.fingerprint !== fingerprint) {
      history.past.push({ nodes: [...graph.nodes], edges: [...graph.edges], fingerprint })
      if (history.past.length > 50) history.past.shift()
    }
    history.future = []
    setHistoryVersion((version) => version + 1)
  }

  function applyHistory(target: "past" | "future") {
    const source = historyRef.current[target]
    const snapshot = source.pop()
    if (!snapshot) return
    const currentGraph = { nodes: [...nodesRef.current], edges: [...edgesRef.current] }
    const opposite = target === "past" ? "future" : "past"
    historyRef.current[opposite].push({
      ...currentGraph,
      fingerprint: JSON.stringify(currentGraph),
    })
    nodesRef.current = snapshot.nodes
    edgesRef.current = snapshot.edges
    isApplyingHistory.current = true
    setNodes(snapshot.nodes)
    setEdges(snapshot.edges)
    setSaved(false)
    setHistoryVersion((version) => version + 1)
    window.setTimeout(() => { isApplyingHistory.current = false }, 0)
  }

  function undo() {
    applyHistory("past")
  }

  function redo() {
    applyHistory("future")
  }

  function readConfig(key: string, fallback: string | number) {
    const config = selected?.data.config as Record<string, unknown> | undefined
    return String(config?.[key] ?? fallback)
  }

  function updateConfig(key: string, value: string | number) {
    if (!selected) return
    recordHistory()
    setNodes((current) => current.map((node) => node.id === selected.id
      ? { ...node, data: { ...node.data, config: { ...((node.data.config as Record<string, unknown> | undefined) ?? {}), [key]: value } } }
      : node))
    setSaved(false)
  }

  function deleteSelected() {
    if (!selected) return
    recordHistory()
    setNodes((current) => current.filter((node) => node.id !== selected.id))
    setEdges((current) => current.filter((edge) => edge.source !== selected.id && edge.target !== selected.id))
    setSaved(false)
  }

  useEffect(() => {
    function handleHistoryShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const target = event.target as HTMLElement
      if (target.closest("input, textarea, select, [contenteditable='true']")) return
      if (event.key.toLowerCase() === "z") {
        event.preventDefault()
        event.shiftKey ? redo() : undo()
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener("keydown", handleHistoryShortcut)
    return () => window.removeEventListener("keydown", handleHistoryShortcut)
  })

  useEffect(() => {
    let active = true
    if (!architectureId) {
      historyRef.current = { past: [], future: [] }
      setHistoryVersion((version) => version + 1)
      setNodes(starter
        ? starter.nodes.map((node) => ({
            ...node,
            data: { ...node.data, config: getDefaultConfig(node.data.type) },
          })) as any[]
        : [])
      setEdges(starter ? starter.edges.map((edge) => ({
        ...edge,
        type: "smoothstep",
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#0f766e", strokeWidth: 2 },
      })) : [])
      setName(starter?.title ?? "Untitled architecture")
      setDescription(starter?.description ?? "")
      setSaved(!starter)
      setConfirmAction(null)
      setLoadError("")
      setIsLoading(false)
      return () => {
        active = false
      }
    }

    setIsLoading(true)
    setLoadError("")
    setNodes([])
    setEdges([])
    setSaved(false)
    historyRef.current = { past: [], future: [] }
    setHistoryVersion((version) => version + 1)
    getArchitecture(architectureId)
      .then((architecture) => {
        if (!active) return
        setName(architecture.name)
        setDescription(architecture.description)
        setNodes(architecture.nodes as any[])
        setEdges(architecture.edges as any[])
        setSaved(true)
      })
      .catch((cause: unknown) => {
        if (active) {
          setLoadError(cause instanceof Error ? cause.message : "Could not load this architecture.")
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [architectureId, setEdges, setNodes, starter])

  useEffect(() => {
    if (!analysisFinding || isLoading || !nodes.length) return
    const affectedId = analysisFinding.componentIds[0]
    const target = nodes.find((node) => node.id === affectedId)
    if (!target) return
    setNodes((current) =>
      current.map((node) => ({
        ...node,
        selected: node.id === affectedId,
        data: {
          ...node.data,
          analysisSeverity:
            node.id === affectedId ? analysisFinding.severity : undefined,
        },
      })),
    )
    setShowOverlay(true)
    window.setTimeout(
      () =>
        setCenter(target.position.x + 95, target.position.y + 35, {
          zoom: 1.2,
          duration: 500,
        }),
      80,
    )
  }, [analysisFinding, isLoading, nodes.length])

  function toggleOverlay() {
    const next = !showOverlay
    setShowOverlay(next)
    setNodes((current) => current.map((node) => ({
      ...node,
      data: {
        ...node.data,
        analysisSeverity: next && analysisFinding?.componentIds.includes(node.id)
          ? analysisFinding.severity
          : undefined,
      },
    })))
  }
  const onConnect = useCallback(
    (connection: Connection) => {
      recordHistory()
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            type: "smoothstep",
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          eds,
        ),
      )
      setSaved(false)
    },
    [setEdges],
  )

  async function handleSave() {
    if (!name.trim()) {
      setLoadError("Architecture name is required before saving.")
      return
    }
    setLoadError("")
    setIsSaving(true)
    try {
      const architecture = await saveArchitecture(
        { name: name.trim(), description, nodes, edges },
        architectureId ?? undefined,
      )
      onArchitectureSaved(architecture._id)
      setName(architecture.name)
      setSaved(true)
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not save this architecture.")
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteArchitecture() {
    if (!architectureId) return
    setLoadError("")
    setIsSaving(true)
    try {
      await deleteArchitecture(architectureId)
      setConfirmAction(null)
      onNavigate("architectures")
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not delete this architecture.")
    } finally {
      setIsSaving(false)
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    const payload = event.dataTransfer.getData("application/archify")
    if (!payload) return
    const item = JSON.parse(payload)
    const position = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    })
    recordHistory()
    setNodes((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        position,
        type: "archify",
        data: {
          label: item.label,
          type: item.type,
          summary: summaries[(item.type as ArchitectureComponentType)],
          color: item.color,
          config: getDefaultConfig(item.type as ArchitectureComponentType),
        },
      },
    ])
    setSaved(false)
  }

  function updateSelected(key: string, value: string) {
    if (!selected) return
    recordHistory()
    setNodes((current) =>
      current.map((node) =>
        node.id === selected.id
          ? { ...node, data: { ...node.data, [key]: value } }
          : node,
      ),
    )
    setSaved(false)
  }

  function clearDesign() {
    setConfirmAction("clear")
  }

  function confirmClearDesign() {
    recordHistory()
    setNodes([])
    setEdges([])
    setSaved(false)
    setConfirmAction(null)
  }

  return (
    <div className="studio-shell">
      <div className="studio-toolbar">
        <div className="studio-title">
          <IconButton label="Back" onClick={() => onNavigate("dashboard")}>
            <ChevronLeft size={18} />
          </IconButton>
          <span>
            <input
              aria-label="Architecture name"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setSaved(false)
              }}
              className="studio-name-input"
            />
            <small>
              <span className="live-dot" />
              {isLoading
                ? "Loading architecture…"
                : isSaving
                  ? "Saving…"
                  : loadError
                    ? "Action failed"
                    : saved
                      ? "All changes saved"
                      : "Unsaved changes"}
            </small>
          </span>
        </div>
        <div className="toolbar-center" data-history-revision={historyVersion}>
          <IconButton label="Undo" onClick={undo} disabled={!historyRef.current.past.length}>
            <Undo2 size={17} />
          </IconButton>
          <IconButton label="Redo" onClick={redo} disabled={!historyRef.current.future.length}>
            <Redo2 size={17} />
          </IconButton>
          <IconButton label="Clear canvas" onClick={clearDesign} disabled={(!nodes.length && !edges.length) || isSaving}>
            <Trash2 size={16} />
          </IconButton>
          {architectureId && (
            <Button
              variant="danger"
              onClick={() => setConfirmAction("delete")}
              disabled={isLoading || isSaving}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={handleSave} disabled={isLoading || isSaving}>
            <Save size={16} />
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
        <div className="toolbar-actions">
          <Button variant="secondary" onClick={() => onNavigate("analyzer")}>
            <ScanSearch size={16} />
            Analyze Architecture
          </Button>
          <Button variant="secondary" onClick={() => onNavigate("validation")}>
            <Check size={16} />
            Validate
          </Button>
          <Button onClick={() => onNavigate("simulations")}>
            <Play size={16} />
            Run Simulation
          </Button>
        </div>
      </div>
      {starter && (
        <section className="studio-brief">
          <div>
            <Badge tone="blue">Design challenge</Badge>
            <h2>{starter.title}</h2>
            <p>{starter.description}</p>
          </div>
          <div>
            <strong>Workload</strong>
            <p>{starter.workload}</p>
          </div>
          <details>
            <summary>Requirements and objectives</summary>
            <p><strong>Objectives:</strong> {starter.objectives.join(" · ")}</p>
            <p><strong>Functional:</strong> {starter.functionalRequirements.join(" · ")}</p>
            <p><strong>Non-functional:</strong> {starter.nonFunctionalRequirements.join(" · ")}</p>
          </details>
        </section>
      )}
      <div className="studio-workspace">
        <aside className="component-library">
          <div className="panel-heading">
            <div>
              <h2>Components</h2>
              <p>Drag onto the canvas</p>
            </div>
            <Badge>14</Badge>
          </div>
          <label className="panel-search">
            <Search size={15} />
              <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search components"
            />
          </label>
          <div className="library-scroll">
            {library.map((group) => (
              <div className="library-group" key={group.category}>
                <p>{group.category}</p>
                {group.items
                  .filter(([label]) =>
                    label.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map(([label, type, Icon]) => (
                    <div
                      className="library-item"
                      key={type}
                      draggable
                      onDragStart={(event) =>
                        event.dataTransfer.setData(
                          "application/archify",
                          JSON.stringify({
                            label,
                            type,
                            color: colors[group.category],
                          }),
                        )
                      }
                    >
                      <span
                        className={`library-icon ${colors[group.category]}`}
                      >
                        <Icon size={17} />
                      </span>
                      <span>
                        <strong>{label}</strong>
                        <small>{summaries[type]}</small>
                      </span>
                      <span className="drag-handle">⠿</span>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </aside>
        <div
          className="canvas-wrap"
          onDrop={onDrop}
          onDragOver={(event) => event.preventDefault()}
        >
          {loadError && <p className="canvas-error" role="alert">{loadError}</p>}
          {isLoading && <p className="canvas-loading">Loading architecture…</p>}
          {confirmAction && (
            <div className="canvas-finding canvas-warning" role="alertdialog" aria-label="Confirm action">
              <div>
                <strong>
                  {confirmAction === "delete"
                    ? "Delete this saved architecture?"
                    : "Clear all components from canvas?"}
                </strong>
                <p>
                  {confirmAction === "delete"
                    ? "This permanently removes the architecture from your database."
                    : "You can still undo or avoid saving if you change your mind."}
                </p>
              </div>
              <Button
                variant="danger"
                disabled={isSaving}
                onClick={() =>
                  confirmAction === "delete" ? void handleDeleteArchitecture() : confirmClearDesign()
                }
              >
                {confirmAction === "delete" ? (isSaving ? "Deleting…" : "Delete") : "Clear"}
              </Button>
              <Button variant="secondary" disabled={isSaving} onClick={() => setConfirmAction(null)}>
                Cancel
              </Button>
            </div>
          )}
          {!isLoading && !nodes.length && (
            <div className="empty-state" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 4 }}>
              <span className="empty-icon"><Server size={24} /></span>
              <h2>Empty architecture canvas</h2>
              <p>Drag components from the left palette onto the canvas, connect them, and click Save.</p>
            </div>
          )}
          <div className="canvas-badge">
            <span className="live-dot" />
            Design graph · {nodes.length} components
          </div>
          <label className="analysis-overlay-toggle">
            <input
              type="checkbox"
              checked={showOverlay}
              onChange={toggleOverlay}
            />
            Show analysis overlay
          </label>
          {analysisFinding && (
            <div
              className={`canvas-finding canvas-${analysisFinding.severity}`}
            >
              <div>
                <Badge
                  tone={analysisFinding.severity === "error" ? "red" : "amber"}
                >
                  {analysisFinding.severity}
                </Badge>
                <strong>{analysisFinding.title}</strong>
                <p>{analysisFinding.recommendation}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  onClearFinding()
                  onNavigate("analyzer")
                }}
              >
                Return to findings
              </Button>
            </div>
          )}
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={(changes) => {
              if (!isApplyingHistory.current && changes.some((change) => change.type === "remove" || (change.type === "position" && !isDraggingNode.current))) recordHistory()
              onNodesChange(changes)
              if (changes.some((change) => change.type !== "select")) setSaved(false)
            }}
            onEdgesChange={(changes) => {
              if (!isApplyingHistory.current && changes.some((change) => change.type === "remove")) recordHistory()
              onEdgesChange(changes)
              if (changes.length) setSaved(false)
            }}
            onConnect={onConnect}
            onNodeDragStart={() => {
              isDraggingNode.current = true
              recordHistory()
            }}
            onNodeDragStop={() => { isDraggingNode.current = false }}
            nodeTypes={nodeTypes}
            fitView
            deleteKeyCode={["Backspace", "Delete"]}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.2}
              color="#cbd5e1"
            />
            <Controls position="bottom-left" />
            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              nodeColor={(node) =>
                node.data.color === "teal"
                  ? "#14b8a6"
                  : node.data.color === "violet"
                    ? "#8b5cf6"
                    : "#4f46f5"
              }
            />
          </ReactFlow>
        </div>
        <aside className="inspector">
          <div className="panel-heading">
            <div>
              <h2>Inspector</h2>
              <p>{selected ? "Configure component" : "Nothing selected"}</p>
            </div>
            <Settings2 size={17} />
          </div>
          <div className="inspector-form">
            <Input
              label="Design description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value)
                setSaved(false)
              }}
            />
          </div>
          {selected ? (
            <div className="inspector-form">
              <div className={`selected-summary ${selected.data.color}`}>
                <span>
                  <Route size={20} />
                </span>
                <div>
                  <strong>{String(selected.data.label)}</strong>
                  <small>{String(selected.data.type)}</small>
                </div>
                <Badge tone="blue">Configured</Badge>
              </div>
              <Input
                label="Component name"
                value={String(selected.data.label)}
                onChange={(event) =>
                  updateSelected("label", event.target.value)
                }
              />
              {selected.data.type === "apiGateway" && (
                <>
                  <Input label="Route path" value={readConfig("routePath", "/api/*")} onChange={(event) => updateConfig("routePath", event.target.value)} />
                  <Select label="HTTP method" value={readConfig("method", "ANY")} onChange={(event) => updateConfig("method", event.target.value)}>
                    <option>ANY</option>
                    <option>GET</option>
                    <option>POST</option>
                  </Select>
                  <Input
                    label="Target service URL"
                    value={readConfig("targetUrl", "http://app-service:3000")}
                    onChange={(event) => updateConfig("targetUrl", event.target.value)}
                  />
                  <Select label="Authentication" value={readConfig("authentication", "JWT")} onChange={(event) => updateConfig("authentication", event.target.value)}>
                    <option>JWT</option>
                    <option>API Key</option>
                    <option>None</option>
                  </Select>
                  <Input
                    label="Rate limit (req/min)"
                    value={readConfig("rateLimit", 1000)}
                    type="number"
                    onChange={(event) => updateConfig("rateLimit", Number(event.target.value))}
                  />
                </>
              )}
              {selected.data.type === "appServer" && (
                <>
                  <Input label="Instances" value={readConfig("instances", 4)} type="number" onChange={(event) => updateConfig("instances", Number(event.target.value))} />
                  <Input label="Capacity (requests/sec per instance)" value={readConfig("capacityRps", 800)} type="number" onChange={(event) => updateConfig("capacityRps", Number(event.target.value))} />
                  <Input label="vCPU per instance" value={readConfig("vCpu", 2)} type="number" onChange={(event) => updateConfig("vCpu", Number(event.target.value))} />
                  <Input label="Memory (GB)" value={readConfig("memoryGb", 4)} type="number" onChange={(event) => updateConfig("memoryGb", Number(event.target.value))} />
                </>
              )}
              {(selected.data.type === "database" || selected.data.type === "nosql" || selected.data.type === "redis") && (
                <>
                  <Input label="Capacity (GB)" value={readConfig("capacityGb", selected.data.type === "redis" ? 8 : 500)} type="number" onChange={(event) => updateConfig("capacityGb", Number(event.target.value))} />
                  <Input label="Max connections" value={readConfig("maxConnections", 200)} type="number" onChange={(event) => updateConfig("maxConnections", Number(event.target.value))} />
                  {selected.data.type === "redis" ? (
                    <Input label="Cache hit rate (%)" value={readConfig("cacheHitRatePercent", 85)} type="number" min="0" max="100" onChange={(event) => updateConfig("cacheHitRatePercent", Number(event.target.value))} />
                  ) : (
                    <Input label="Query capacity per second" value={readConfig("capacityQps", selected.data.type === "nosql" ? 2500 : 1800)} type="number" onChange={(event) => updateConfig("capacityQps", Number(event.target.value))} />
                  )}
                </>
              )}
              {(selected.data.type === "queue" || selected.data.type === "kafka") && (
                <>
                  <Input label={selected.data.type === "queue" ? "Maximum queue depth" : "Broker count"} value={readConfig(selected.data.type === "queue" ? "maxDepth" : "brokers", selected.data.type === "queue" ? 100000 : 3)} type="number" onChange={(event) => updateConfig(selected.data.type === "queue" ? "maxDepth" : "brokers", Number(event.target.value))} />
                  {selected.data.type === "queue" ? (
                    <Select label="Delivery guarantee" value={readConfig("delivery", "At-least-once")} onChange={(event) => updateConfig("delivery", event.target.value)}>
                      <option>At-most-once</option><option>At-least-once</option><option>Exactly-once</option>
                    </Select>
                  ) : (
                    <Input label="Partitions" value={readConfig("partitions", 6)} type="number" onChange={(event) => updateConfig("partitions", Number(event.target.value))} />
                  )}
                </>
              )}
              <div className="inspector-actions">
                <Button
                  variant="danger"
                    onClick={deleteSelected}
                >
                  <Trash2 size={15} />
                  Delete component
                </Button>
              </div>
            </div>
          ) : (
            <div className="inspector-empty">
              <span>
                <Settings2 size={24} />
              </span>
              <h3>Select a component</h3>
              <p>
                Click any node on the canvas to view and edit its configuration.
              </p>
            </div>
          )}
        </aside>
      </div>
      <div className="statusbar">
        <span><span className="status-dot" />Design workspace ready</span>
        <span>{nodes.length} components · {edges.length} connections</span>
        <span>{saved ? "Saved to account" : "Manual save required"}</span>
      </div>
    </div>
  )
}

export function ArchitectureStudio({
  onNavigate,
  analysisFinding,
  onClearFinding,
  architectureId,
  onArchitectureSaved,
  starter,
}: {
  onNavigate: (page: Page) => void
  analysisFinding: AnalyzerFinding | null
  onClearFinding: () => void
  architectureId: string | null
  onArchitectureSaved: (id: string) => void
  starter: ArchitectureStarter | null
}) {
  return (
    <ReactFlowProvider>
      <StudioCanvas
        onNavigate={onNavigate}
        analysisFinding={analysisFinding}
        onClearFinding={onClearFinding}
        architectureId={architectureId}
        onArchitectureSaved={onArchitectureSaved}
        starter={starter}
      />
    </ReactFlowProvider>
  )
}
