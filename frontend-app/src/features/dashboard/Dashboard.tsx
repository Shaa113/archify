import {
  ArrowRight,
  Boxes,
  Clock3,
  MoreHorizontal,
  Play,
  Plus,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react"
import { BlueprintGenerator } from "../generation/BlueprintGenerator"
import type { Page } from "../../App"
import {
  Badge,
  Button,
  Card,
  IconButton,
  PageHeader,
} from "../../components/ui"

const projects = [
  {
    name: "Commerce Platform v2",
    type: "Microservices",
    nodes: 14,
    updated: "12 min ago",
    color: "violet",
  },
  {
    name: "Global URL Shortener",
    type: "Distributed system",
    nodes: 9,
    updated: "Yesterday",
    color: "cyan",
  },
  {
    name: "Real-time Analytics",
    type: "Event-driven",
    nodes: 18,
    updated: "3 days ago",
    color: "teal",
  },
]

export function Dashboard({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  return (
    <div className="dashboard">
      <PageHeader
        eyebrow="Monday, June 16"
        title="Good morning, Alex"
        description="Design, test, and optimize your next system architecture."
        actions={
          <Button onClick={() => onNavigate("studio")}>
            <Plus size={17} />
            Create Architecture
          </Button>
        }
      />
      <section className="hero-banner">
        <div>
          <Badge tone="violet">
            <Sparkles size={12} />
            Architecture workspace
          </Badge>
          <h2>
            Turn system ideas into
            <br />
            production-ready designs.
          </h2>
          <p>
            Model services, validate patterns, and estimate performance before
            writing infrastructure code.
          </p>
          <Button variant="secondary" onClick={() => onNavigate("studio")}>
            Open Studio <ArrowRight size={16} />
          </Button>
        </div>
        <div className="hero-diagram" aria-hidden="true">
          <span className="diagram-node one">API</span>
          <span className="diagram-line line-one" />
          <span className="diagram-node two">App</span>
          <span className="diagram-line line-two" />
          <span className="diagram-node three">DB</span>
        </div>
      </section>
      <BlueprintGenerator />
      <div className="stats-grid">
        <Card>
          <span className="stat-icon blue">
            <Boxes size={20} />
          </span>
          <div>
            <p>Saved architectures</p>
            <strong>12</strong>
            <small>3 active this week</small>
          </div>
        </Card>
        <Card>
          <span className="stat-icon violet">
            <Play size={20} />
          </span>
          <div>
            <p>Simulation runs</p>
            <strong>48</strong>
            <small>+12 this month</small>
          </div>
        </Card>
        <Card>
          <span className="stat-icon teal">
            <Zap size={20} />
          </span>
          <div>
            <p>Validation score</p>
            <strong>94%</strong>
            <small>Across recent projects</small>
          </div>
        </Card>
      </div>
      <div className="dashboard-grid">
        <Card className="projects-card">
          <div className="section-heading">
            <div>
              <h2>Recent architectures</h2>
              <p>Continue where you left off</p>
            </div>
            <Button variant="ghost" onClick={() => onNavigate("architectures")}>
              View all <ArrowRight size={15} />
            </Button>
          </div>
          <div className="project-list">
            {projects.map((project) => (
              <button
                className="project-row"
                key={project.name}
                onClick={() => onNavigate("studio")}
              >
                <span className={`project-icon ${project.color}`}>
                  <Workflow size={19} />
                </span>
                <span className="project-name">
                  <strong>{project.name}</strong>
                  <small>{project.type}</small>
                </span>
                <Badge>{project.nodes} components</Badge>
                <span className="updated">
                  <Clock3 size={13} />
                  {project.updated}
                </span>
                <MoreHorizontal size={17} />
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <div className="section-heading">
            <div>
              <h2>Quick start</h2>
              <p>Use a proven pattern</p>
            </div>
          </div>
          <div className="template-list">
            {["URL Shortener", "E-commerce Platform", "Real-time Chat"].map(
              (name, index) => (
                <button key={name} onClick={() => onNavigate("studio")}>
                  <span className={`template-num n${index + 1}`}>
                    0{index + 1}
                  </span>
                  <span>
                    <strong>{name}</strong>
                    <small>{[9, 16, 12][index]} components</small>
                  </span>
                  <ArrowRight size={16} />
                </button>
              ),
            )}
          </div>
        </Card>
        <Card className="activity-card">
          <div className="section-heading">
            <div>
              <h2>Recent activity</h2>
              <p>Changes across your workspace</p>
            </div>
          </div>
          <div className="timeline">
            <span />
            <p>
              <strong>Simulation completed</strong>
              <small>Commerce Platform v2 · 12 min ago</small>
            </p>
          </div>
          <div className="timeline">
            <span />
            <p>
              <strong>3 warnings resolved</strong>
              <small>Global URL Shortener · Yesterday</small>
            </p>
          </div>
          <div className="timeline">
            <span />
            <p>
              <strong>Architecture shared</strong>
              <small>Real-time Analytics · 3 days ago</small>
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
