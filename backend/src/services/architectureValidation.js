import { z } from 'zod';

const nodeSchema = z.object({
  id: z.string().min(1).max(100),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite()
  }),
  data: z.record(z.string(), z.unknown())
}).passthrough();

const edgeSchema = z.object({
  id: z.string().min(1).max(100),
  source: z.string().min(1).max(100),
  target: z.string().min(1).max(100)
}).passthrough();

export const architectureSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(''),
  nodes: z.array(nodeSchema).max(500),
  edges: z.array(edgeSchema).max(1000)
}).superRefine((architecture, context) => {
  const nodeIds = new Set();
  for (const [index, node] of architecture.nodes.entries()) {
    if (nodeIds.has(node.id)) {
      context.addIssue({ code: 'custom', path: ['nodes', index, 'id'], message: 'Component IDs must be unique.' });
    }
    nodeIds.add(node.id);
  }

  const edgeIds = new Set();
  for (const [index, edge] of architecture.edges.entries()) {
    if (edgeIds.has(edge.id)) {
      context.addIssue({ code: 'custom', path: ['edges', index, 'id'], message: 'Connection IDs must be unique.' });
    }
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      context.addIssue({ code: 'custom', path: ['edges', index], message: 'Connections must reference existing components.' });
    }
  }
});

export const architecturePatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  nodes: z.array(nodeSchema).max(500).optional(),
  edges: z.array(edgeSchema).max(1000).optional()
}).strict();

export const preferencesPatchSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  defaultSimulationRps: z.number().int().min(1).max(10_000_000).optional(),
  emailNotifications: z.boolean().optional(),
  analysisNotifications: z.boolean().optional(),
  simulationNotifications: z.boolean().optional()
}).strict().refine((preferences) => Object.keys(preferences).length > 0, {
  message: 'At least one preference is required.'
});