import type { ArchitectureComponentType } from "../../types"
import type { SystemDesignProblem } from "./problemTypes"

function node(
  id: string,
  label: string,
  type: ArchitectureComponentType,
  summary: string,
  color: string,
  x: number,
  y: number,
) {
  return { id, type: "archify" as const, position: { x, y }, data: { label, type, summary, color } }
}

function edge(source: string, target: string) {
  return { id: `${source}-${target}`, source, target }
}

export const systemDesignProblems: SystemDesignProblem[] = [
  {
    id: "url-shortener",
    title: "URL Shortener",
    category: "Fundamentals",
    difficulty: "Easy",
    description: "Design a service that creates compact links and redirects visitors quickly and reliably.",
    objectives: ["Choose a collision-resistant short-code strategy", "Keep redirect latency low", "Separate redirect reads from link creation"],
    functionalRequirements: ["Create a short URL from a long URL", "Redirect a short code to its destination", "Allow optional expiration"],
    nonFunctionalRequirements: ["Redirects should remain available during traffic spikes", "Read traffic is much higher than write traffic"],
    workload: "Assume 10 million new links per month and a 100:1 redirect-to-create ratio.",
    nodes: [
      node("client", "Web Client", "client", "Create links · follow redirects", "blue", 30, 120),
      node("gateway", "API Gateway", "apiGateway", "Write and redirect routes", "blue", 260, 120),
      node("app", "Link Service", "appServer", "Code generation · redirects", "violet", 500, 120),
      node("cache", "Redis Cache", "redis", "Hot-code lookup", "teal", 750, 30),
      node("db", "Link Database", "database", "Code-to-URL records", "teal", 750, 210),
    ],
    edges: [edge("client", "gateway"), edge("gateway", "app"), edge("app", "cache"), edge("cache", "db")],
  },
  {
    id: "chat-system",
    title: "Real-time Chat System",
    category: "Messaging and notifications",
    difficulty: "Medium",
    description: "Design one-to-one and group messaging with durable delivery and online presence.",
    objectives: ["Model persistent message storage", "Distinguish online delivery from offline delivery", "Scale fan-out without blocking message writes"],
    functionalRequirements: ["Send direct and group messages", "Retrieve conversation history", "Queue messages for offline users"],
    nonFunctionalRequirements: ["Messages should be durable", "Online delivery should feel real-time", "Ordering is preserved per conversation"],
    workload: "Assume 5 million daily users, 40 messages per user per day, with evening traffic peaks.",
    nodes: [
      node("client", "Chat Clients", "client", "WebSocket connections", "blue", 30, 120),
      node("gateway", "API Gateway", "apiGateway", "Authentication · routing", "blue", 250, 120),
      node("app", "Chat Service", "appServer", "Conversation APIs", "violet", 470, 120),
      node("queue", "Message Queue", "queue", "Offline delivery buffer", "amber", 690, 30),
      node("worker", "Delivery Workers", "worker", "Fan-out · retries", "violet", 900, 30),
      node("db", "Message Store", "database", "Conversation history", "teal", 690, 220),
    ],
    edges: [edge("client", "gateway"), edge("gateway", "app"), edge("app", "queue"), edge("queue", "worker"), edge("app", "db")],
  },
  {
    id: "notification-service",
    title: "Notification Service",
    category: "Messaging and notifications",
    difficulty: "Medium",
    description: "Build a multi-channel notification pipeline that accepts events and delivers them with retries.",
    objectives: ["Decouple event producers from delivery providers", "Design retry and dead-letter behavior", "Prevent duplicate user-visible notifications"],
    functionalRequirements: ["Accept notification requests", "Deliver email, push, or SMS", "Track delivery status"],
    nonFunctionalRequirements: ["Absorb bursts without dropping requests", "Support at-least-once delivery with idempotency"],
    workload: "Assume 20 million notifications per day with short bursts up to 10 times the hourly average.",
    nodes: [
      node("client", "Product Services", "client", "Notification producers", "blue", 30, 120),
      node("gateway", "API Gateway", "apiGateway", "Validate · authorize", "blue", 250, 120),
      node("app", "Notification API", "appServer", "Preferences · templates", "violet", 470, 120),
      node("queue", "Delivery Queue", "queue", "Backpressure · retries", "amber", 690, 120),
      node("worker", "Channel Workers", "worker", "Provider delivery", "violet", 910, 120),
      node("db", "Delivery Store", "database", "Status · idempotency keys", "teal", 470, 280),
    ],
    edges: [edge("client", "gateway"), edge("gateway", "app"), edge("app", "queue"), edge("queue", "worker"), edge("app", "db")],
  },
  {
    id: "video-streaming",
    title: "Video Streaming Platform",
    category: "Media and streaming",
    difficulty: "Hard",
    description: "Design an on-demand video platform that stores source media and serves viewers from edge locations.",
    objectives: ["Separate media ingest from playback", "Use object storage and CDN delivery", "Estimate read-heavy metadata and origin traffic"],
    functionalRequirements: ["Upload and transcode video assets", "Browse a catalog", "Stream content with adaptive renditions"],
    nonFunctionalRequirements: ["Playback startup should be fast", "The origin should survive regional traffic spikes", "Media assets remain durable"],
    workload: "Assume 8 million daily viewers, 90 minutes watched per viewer, and a 95% edge-cache hit rate.",
    nodes: [
      node("client", "Viewer Apps", "client", "Playback requests", "blue", 20, 130),
      node("cdn", "Global CDN", "cdn", "Cached video segments", "blue", 230, 130),
      node("gateway", "Playback API", "apiGateway", "Catalog · access checks", "blue", 450, 130),
      node("app", "Catalog Service", "appServer", "Metadata · playback URLs", "violet", 670, 130),
      node("storage", "Object Storage", "objectStorage", "Source and rendition files", "teal", 900, 30),
      node("db", "Catalog Database", "database", "Titles · user state", "teal", 900, 230),
    ],
    edges: [edge("client", "cdn"), edge("cdn", "gateway"), edge("gateway", "app"), edge("app", "storage"), edge("app", "db")],
  },
  {
    id: "flash-sale",
    title: "Flash Sale Platform",
    category: "High-traffic systems",
    difficulty: "Hard",
    description: "Design a limited-inventory sale that handles intense demand while avoiding overselling.",
    objectives: ["Protect inventory consistency", "Control hot-key and database pressure", "Use queues for asynchronous order processing"],
    functionalRequirements: ["Show available inventory", "Reserve an item during checkout", "Confirm or expire a reservation"],
    nonFunctionalRequirements: ["Do not oversell inventory", "Handle sudden traffic bursts", "Return a clear result to every buyer"],
    workload: "Assume 2 million users arrive within 60 seconds for 50,000 items.",
    nodes: [
      node("client", "Buyer Apps", "client", "Browse · checkout", "blue", 20, 130),
      node("cdn", "CDN", "cdn", "Cache catalog pages", "blue", 220, 30),
      node("lb", "Load Balancer", "loadBalancer", "Distribute checkout load", "blue", 220, 220),
      node("app", "Order Service", "appServer", "Reserve · confirm", "violet", 450, 130),
      node("cache", "Inventory Cache", "redis", "Hot SKU counters", "teal", 680, 30),
      node("queue", "Order Queue", "queue", "Async order workflow", "amber", 680, 220),
      node("db", "Inventory Database", "database", "Source-of-truth stock", "teal", 910, 130),
    ],
    edges: [edge("client", "cdn"), edge("client", "lb"), edge("lb", "app"), edge("app", "cache"), edge("app", "queue"), edge("queue", "db")],
  },
]