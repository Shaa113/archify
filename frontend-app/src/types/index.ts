export type ArchitectureComponentType = "dns" | "cdn" | "apiGateway" | "rateLimiter" | "loadBalancer" | "appServer" | "worker" | "redis" | "database" | "objectStorage" | "kafka" | "queue" | "monitoring" | "logging"

export type RouteMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"

export interface GatewayRoute {
  id: number
  method: RouteMethod
  path: string
  target: string
  auth: string
  rateLimit: number
  status: "Active" | "Draft"
}
