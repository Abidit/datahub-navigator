import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { entityByUrn, lineageFromUrn, searchEntitiesData } from './lineage';

const gmsUrl = process.env.DATAHUB_GMS_URL;
if (gmsUrl) {
  process.stderr.write(`DataHub MCP: connecting to ${gmsUrl}\n`);
} else {
  process.stderr.write('DataHub MCP: running in demo mode\n');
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
    const lineage = lineageFromUrn(urn, direction, depth);
    if (!lineage) return errorResult(`Unknown URN: ${urn}`);
    return jsonResult(lineage);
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
    jsonResult({ entities: searchEntitiesData(query, entity_types) })
);

server.registerTool(
  'datahub_get_entity',
  {
    description:
      'Fetch a single DataHub entity by URN, including schema, ownership, and tags.',
    inputSchema: { urn: z.string() },
  },
  async ({ urn }) => {
    const entity = entityByUrn(urn);
    if (!entity) return errorResult(`Unknown URN: ${urn}`);
    return jsonResult(entity);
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
