export const SERVICE_TOPOLOGY = [
  { name: 'api-gateway', port: 8080, prefix: '/api/*, /health, /ready', role: 'Edge gateway: CORS, helmet, rate limits, JWT cookie check' },
  { name: 'identity-service', port: 4001, prefix: '/api/auth/*', role: 'Users, sessions, preferences, account deletion' },
  { name: 'architecture-service', port: 4002, prefix: '/api/architectures/*, /api/analysis/*, /api/ai/*, /api/dashboard/*, /api/meta/*', role: 'Architectures, validation, analyzer, Gemini AI, dashboard' },
  { name: 'simulation-service', port: 4003, prefix: '/api/simulations/*', role: 'Deterministic capacity engine & SimulationRun history' }
];

export const API_ROUTE_CATALOG = [
  { method: 'GET', path: '/health', service: 'api-gateway', targetPort: 8080, authRequired: false, rateLimit: 'None', description: 'Gateway liveness check' },
  { method: 'GET', path: '/ready', service: 'api-gateway', targetPort: 8080, authRequired: false, rateLimit: 'None', description: 'Aggregate readiness check across all services' },
  { method: 'GET', path: '/api/meta/routes', service: 'architecture-service', targetPort: 4002, authRequired: false, rateLimit: 'None', description: 'Microservices route catalog' },
  { method: 'POST', path: '/api/auth/register', service: 'identity-service', targetPort: 4001, authRequired: false, rateLimit: '10 / 15m', description: 'Create user account and set archify_session cookie' },
  { method: 'POST', path: '/api/auth/login', service: 'identity-service', targetPort: 4001, authRequired: false, rateLimit: '10 / 15m', description: 'Authenticate user and set archify_session cookie' },
  { method: 'POST', path: '/api/auth/logout', service: 'identity-service', targetPort: 4001, authRequired: false, rateLimit: 'None', description: 'Clear archify_session cookie' },
  { method: 'GET', path: '/api/auth/session', service: 'identity-service', targetPort: 4001, authRequired: false, rateLimit: 'None', description: 'Inspect current cookie session' },
  { method: 'GET', path: '/api/auth/me', service: 'identity-service', targetPort: 4001, authRequired: true, rateLimit: 'None', description: 'Get authenticated profile' },
  { method: 'PATCH', path: '/api/auth/me', service: 'identity-service', targetPort: 4001, authRequired: true, rateLimit: 'None', description: 'Update name or email' },
  { method: 'GET', path: '/api/auth/preferences', service: 'identity-service', targetPort: 4001, authRequired: true, rateLimit: 'None', description: 'Get saved account preferences' },
  { method: 'PATCH', path: '/api/auth/preferences', service: 'identity-service', targetPort: 4001, authRequired: true, rateLimit: 'None', description: 'Update account preferences' },
  { method: 'PATCH', path: '/api/auth/password', service: 'identity-service', targetPort: 4001, authRequired: true, rateLimit: 'None', description: 'Change account password' },
  { method: 'DELETE', path: '/api/auth/account', service: 'identity-service', targetPort: 4001, authRequired: true, rateLimit: 'None', description: 'Delete account and cascade across services' },
  { method: 'GET', path: '/api/dashboard/summary', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Workspace counts, latest metrics, and recent activity' },
  { method: 'GET', path: '/api/architectures', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'List user architectures (paginated)' },
  { method: 'POST', path: '/api/architectures', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Create saved architecture' },
  { method: 'GET', path: '/api/architectures/:id', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Get saved architecture by ID' },
  { method: 'PATCH', path: '/api/architectures/:id', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Update/rename saved architecture' },
  { method: 'DELETE', path: '/api/architectures/:id', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Delete saved architecture and cascade runs' },
  { method: 'POST', path: '/api/architectures/:id/validate', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Run deterministic graph validation rules' },
  { method: 'POST', path: '/api/architectures/:id/analyze', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Run rules-based analyzer and persist AnalysisRun' },
  { method: 'GET', path: '/api/architectures/:id/analysis', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Get latest AnalysisRun for architecture' },
  { method: 'GET', path: '/api/architectures/:id/analysis/history', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'List AnalysisRun history for architecture' },
  { method: 'GET', path: '/api/analysis/:id', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Get AnalysisRun by ID' },
  { method: 'PATCH', path: '/api/analysis/:id/reviews', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Persist finding review/dismiss state' },
  { method: 'POST', path: '/api/simulations', service: 'simulation-service', targetPort: 4003, authRequired: true, rateLimit: '30 / 15m', description: 'Run capacity model and persist SimulationRun' },
  { method: 'GET', path: '/api/simulations', service: 'simulation-service', targetPort: 4003, authRequired: true, rateLimit: 'None', description: 'List SimulationRuns (optional architectureId, paginated)' },
  { method: 'POST', path: '/api/ai/requirements', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: '10 / 15m', description: 'Generate versioned architecture blueprint via Gemini' },
  { method: 'GET', path: '/api/ai/blueprints', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'List saved Blueprints newest first (paginated)' },
  { method: 'GET', path: '/api/ai/blueprints/:id', service: 'architecture-service', targetPort: 4002, authRequired: true, rateLimit: 'None', description: 'Get saved Blueprint by ID' }
];
