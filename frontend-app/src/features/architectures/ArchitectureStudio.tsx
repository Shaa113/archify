import {
  useCallback,
  useEffect,
  useMemo,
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
  Zap,
} from "lucide-react"
import type { Page } from "../../App"
import { Badge, Button, IconButton, Input, Select } from "../../components/ui"
import type { ArchitectureComponentType } from "../../types"
import type { AnalyzerFinding } from "../analyzer/types"

type ArchitectureNodeData = {
  label: string
  type: ArchitectureComponentType
  summary: string
  color: string
  analysisSeverity?: string
}

const library = [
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
  Networking: "blue",
  Compute: "violet",
  Storage: "teal",
  Messaging: "amber",
}
const summaries: Record<ArchitectureComponentType, string> = {
  dns: "Geo routing",
  cdn: "Global edge cache",
  apiGateway: "JWT · 1,000 rpm",
  rateLimiter: "Token bucket",
  loadBalancer: "Round robin",
  appServer: "4 instances · 2 vCPU",
  worker: "Concurrency 10",
  redis: "8 GB · 85% hit",
  database: "PostgreSQL · 500 GB",
  objectStorage: "Standard tier",
  kafka: "3 brokers",
  queue: "At-least-once",
  monitoring: "Metrics enabled",
  logging: "30 day retention",
}

const initialNodes = [
  {
    id: "1",
    position: { x: 80, y: 90 },
    data: {
      label: "Public DNS",
      type: "dns",
      summary: "Geo routing",
      color: "blue",
    },
    type: "archify",
  },
  {
    id: "2",
    position: { x: 340, y: 90 },
    data: {
      label: "API Gateway",
      type: "apiGateway",
      summary: "JWT · 1,000 rpm",
      color: "blue",
    },
    type: "archify",
  },
  {
    id: "3",
    position: { x: 620, y: 20 },
    data: {
      label: "App Server A",
      type: "appServer",
      summary: "4 instances · 2 vCPU",
      color: "violet",
    },
    type: "archify",
  },
  {
    id: "4",
    position: { x: 620, y: 180 },
    data: {
      label: "Redis Cache",
      type: "redis",
      summary: "8 GB · 85% hit",
      color: "teal",
    },
    type: "archify",
  },
  {
    id: "5",
    position: { x: 890, y: 100 },
    data: {
      label: "Primary Database",
      type: "database",
      summary: "PostgreSQL · 500 GB",
      color: "teal",
    },
    type: "archify",
  },
] as any[]

const initialEdges = [
  { id: "e1", source: "1", target: "2" },
  { id: "e2", source: "2", target: "3" },
  { id: "e3", source: "2", target: "4" },
  { id: "e4", source: "3", target: "5" },
  { id: "e5", source: "4", target: "5" },
].map((edge) => ({
  ...edge,
  type: "smoothstep",
  animated: true,
  markerEnd: { type: MarkerType.ArrowClosed },
  style: { stroke: "#6366f1", strokeWidth: 2 },
}))

function ArchifyNode({ data, selected }: NodeProps) {
  const node = data as ArchitectureNodeData
  const Icon =
    node.type === "database"
      ? Database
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
}: {
  onNavigate: (page: Page) => void
  analysisFinding: AnalyzerFinding | null
  onClearFinding: () => void
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [query, setQuery] = useState("")
  const [saved, setSaved] = useState(true)
  const { screenToFlowPosition, setCenter } = useReactFlow()
  const [showOverlay, setShowOverlay] = useState(Boolean(analysisFinding))
  const selected = nodes.find((node) => node.selected)
  const nodeTypes = useMemo(() => ({ archify: ArchifyNode }), [])

  useEffect(() => {
    if (!analysisFinding) return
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
  }, [analysisFinding])

  function toggleOverlay() {
    const next = !showOverlay
    setShowOverlay(next)
    setNodes((current) =>
      current.map((node) => ({
        ...node,
        data: {
          ...node.data,
          analysisSeverity: next
            ? node.id === "5"
              ? "warning"
              : node.id === "3"
                ? "error"
                : node.id === "4"
                  ? "passed"
                  : undefined
            : undefined,
        },
      })),
    )
  }
  const onConnect = useCallback(
    (connection: Connection) =>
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
      ),
    [setEdges],
  )

  function onDrop(event: DragEvent) {
    event.preventDefault()
    const payload = event.dataTransfer.getData("application/archify")
    if (!payload) return
    const item = JSON.parse(payload)
    const position = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    })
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
        },
      },
    ])
    setSaved(false)
  }

  function updateSelected(key: string, value: string) {
    if (!selected) return
    setNodes((current) =>
      current.map((node) =>
        node.id === selected.id
          ? { ...node, data: { ...node.data, [key]: value } }
          : node,
      ),
    )
    setSaved(false)
  }

  return (
    <div className="studio-shell">
      <div className="studio-toolbar">
        <div className="studio-title">
          <IconButton label="Back" onClick={() => onNavigate("dashboard")}>
            <ChevronLeft size={18} />
          </IconButton>
          <span>
            <strong>Commerce Platform v2</strong>
            <small>
              <span className="live-dot" />
              {saved ? "All changes saved" : "Unsaved changes"}
            </small>
          </span>
        </div>
        <div className="toolbar-center">
          <IconButton label="Undo">
            <Undo2 size={17} />
          </IconButton>
          <IconButton label="Redo">
            <Redo2 size={17} />
          </IconButton>
          <span />
          <Button variant="secondary" onClick={() => setSaved(true)}>
            <Save size={16} />
            Save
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
          <div className="canvas-badge">
            <span className="live-dot" />
            Live architecture · 5 services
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
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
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
                <Badge tone="green">Healthy</Badge>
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
                  <Input label="Route path" defaultValue="/api/*" />
                  <Select label="HTTP method" defaultValue="ANY">
                    <option>ANY</option>
                    <option>GET</option>
                    <option>POST</option>
                  </Select>
                  <Input
                    label="Target service URL"
                    defaultValue="http://app-service:3000"
                  />
                  <Select label="Authentication" defaultValue="JWT">
                    <option>JWT</option>
                    <option>API Key</option>
                    <option>None</option>
                  </Select>
                  <Input
                    label="Rate limit (req/min)"
                    defaultValue="1000"
                    type="number"
                  />
                </>
              )}
              {selected.data.type === "appServer" && (
                <>
                  <Input label="Instances" defaultValue="4" type="number" />
                  <Input
                    label="vCPU per instance"
                    defaultValue="2"
                    type="number"
                  />
                  <Input label="Memory (GB)" defaultValue="4" type="number" />
                </>
              )}
              {(selected.data.type === "database" ||
                selected.data.type === "redis") && (
                <>
                  <Input
                    label="Capacity (GB)"
                    defaultValue={selected.data.type === "redis" ? "8" : "500"}
                    type="number"
                  />
                  <Input
                    label="Max connections"
                    defaultValue="200"
                    type="number"
                  />
                </>
              )}
              <div className="inspector-actions">
                <Button
                  variant="danger"
                  onClick={() =>
                    setNodes((current) =>
                      current.filter((node) => node.id !== selected.id),
                    )
                  }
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
        <span>
          <span className="status-dot" />
          Architecture connected
        </span>
        <span>5 components · 5 connections</span>
        <span>Autosave on</span>
      </div>
    </div>
  )
}

export function ArchitectureStudio({
  onNavigate,
  analysisFinding,
  onClearFinding,
}: {
  onNavigate: (page: Page) => void
  analysisFinding: AnalyzerFinding | null
  onClearFinding: () => void
}) {
  return (
    <ReactFlowProvider>
      <StudioCanvas
        onNavigate={onNavigate}
        analysisFinding={analysisFinding}
        onClearFinding={onClearFinding}
      />
    </ReactFlowProvider>
  )
}
