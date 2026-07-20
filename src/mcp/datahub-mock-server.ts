import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { GRAPH_EDGES, GRAPH_NODES } from '../lib/graphData';
import type { GraphNode } from '../types/graph';
import {
  type DataHubEdge,
  type DataHubEntity,
  type DataHubNode,
  ID_BY_URN,
  toDataHubEntity,
  toDataHubNode,
} from './urn';

const gmsUrl = process.env.DATAHUB_GMS_URL;
if (gmsUrl) {
  process.stderr.write(`DataHub MCP: connecting to ${gmsUrl}\n`);
} else {
  process.stderr.write('DataHub MCP: running in demo mode\n');
}

const NODE_BY_ID = new Map<string, GraphNode>(
  GRAPH_NODES.map((node) => [node.id, node])
);

const DEFAULT_DEPTH = 20;

function lineageFrom(
  startId: string,
  direction: 'upstream' | 'downstream',
  depth: number
): { nodes: DataHubNode[]; edges: DataHubEdge[] } {
  const visited = new Set<string>([startId]);
  const edgeIds = new Set<string>();
  let frontier = [startId];

  for (let level = 0; level < depth && frontier.length > 0; level++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const edge of GRAPH_EDGES) {
        const matches =
          direction === 'downstream' ? edge.source === id : edge.target === id;
        if (!matches) continue;
        edgeIds.add(edge.id);
        const neighbor = direction === 'downstream' ? edge.target : edge.source;
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }

  const nodes = [...visited]
    .map((id) => NODE_BY_ID.get(id))
    .filter((node): node is GraphNode => node !== undefined)
    .map(toDataHubNode);
  const edges = GRAPH_EDGES.filter((edge) => edgeIds.has(edge.id)).map(
    (edge) => {
      const source = NODE_BY_ID.get(edge.source);
      const target = NODE_BY_ID.get(edge.target);
      return {
        source: source ? toDataHubNode(source).urn : edge.source,
        target: target ? toDataHubNode(target).urn : edge.target,
      };
    }
  );

  return { nodes, edges };
}

function searchEntities(
  query: string,
  entityTypes?: string[]
): DataHubEntity[] {
  const needle = query.toLowerCase();
  return GRAPH_NODES.filter((node) => {
    const entity = toDataHubEntity(node);
    if (entityTypes && entityTypes.length > 0) {
      if (!entityTypes.includes(entity.type)) return false;
    }
    return (
      node.label.toLowerCase().includes(needle) ||
      node.description.toLowerCase().includes(needle) ||
      node.tags.some((tag) => tag.toLowerCase().includes(needle))
    );
  }).map(toDataHubEntity);
}

function jsonResult(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload) }],
  };
}

function errorResult(message: string) {
  return {
    content: [
      { type: 'text' as const, text: JSON.stringify({ error: message }) },
    ],
    isError: true,
  };
}

const server = new McpServer({ name: 'datahub-mock', version: '0.1.0' });

server.registerTool(
  'datahub_get_lineage',
  {
    description:
      'Get upstream or downstream lineage for a DataHub entity URN. Returns nodes and edges in DataHub URN format.',
    inputSchema: {
      urn: z.string(),
      direction: z.enum(['upstream', 'downstream']),
      depth: z.number().int().positive().optional(),
    },
  },
  async ({ urn, direction, depth }) => {
    const id = ID_BY_URN.get(urn);
    if (!id) return errorResult(`Unknown URN: ${urn}`);
    return jsonResult(lineageFrom(id, direction, depth ?? DEFAULT_DEPTH));
  }
);

server.registerTool(
  'datahub_search_entities',
  {
    description:
      'Search DataHub entities by name, description, or tag. Optionally filter by entity types (DATASET, DATA_JOB, ML_MODEL, DASHBOARD).',
    inputSchema: {
      query: z.string(),
      entity_types: z.array(z.string()).optional(),
    },
  },
  async ({ query, entity_types }) =>
    jsonResult({ entities: searchEntities(query, entity_types) })
);

server.registerTool(
  'datahub_get_entity',
  {
    description:
      'Fetch a single DataHub entity by URN, including schema, ownership, and tags.',
    inputSchema: { urn: z.string() },
  },
  async ({ urn }) => {
    const id = ID_BY_URN.get(urn);
    const node = id ? NODE_BY_ID.get(id) : undefined;
    if (!node) return errorResult(`Unknown URN: ${urn}`);
    return jsonResult(toDataHubEntity(node));
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  process.stderr.write(`datahub-mock-server failed: ${String(error)}\n`);
  process.exit(1);
});
