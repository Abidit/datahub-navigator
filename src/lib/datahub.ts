import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { GRAPH_EDGES, GRAPH_NODES } from '@/lib/graphData';
import {
  type DataHubEdge,
  type DataHubEntity,
  ID_BY_URN,
  toGraphNode,
  URN_BY_ID,
} from '@/mcp/urn';
import type { GraphEdge, GraphNode } from '@/types/graph';

export type GraphSource = 'datahub-mcp' | 'static';

export interface LineageGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  source: GraphSource;
}

const CALL_TIMEOUT_MS = 8000;

let clientPromise: Promise<Client> | null = null;

export function isDataHubConfigured(): boolean {
  return Boolean(process.env.DATAHUB_GMS_URL);
}

function buildSpawnEnv(
  gmsUrl: string,
  gmsToken: string | undefined
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  env.DATAHUB_GMS_URL = gmsUrl;
  if (gmsToken) env.DATAHUB_GMS_TOKEN = gmsToken;
  return env;
}

function createClient(): Promise<Client> {
  const gmsUrl = process.env.DATAHUB_GMS_URL;
  const gmsToken = process.env.DATAHUB_GMS_TOKEN;
  const transport = new StdioClientTransport({
    command: path.join(process.cwd(), 'node_modules', '.bin', 'tsx'),
    args: [path.join(process.cwd(), 'src', 'mcp', 'datahub-mock-server.ts')],
    ...(gmsUrl ? { env: buildSpawnEnv(gmsUrl, gmsToken) } : {}),
  });
  const client = new Client({ name: 'datahub-navigator', version: '0.1.0' });
  return client.connect(transport).then(() => client);
}

function getClient(): Promise<Client> {
  if (!clientPromise) {
    const promise = createClient();
    promise.catch(() => {
      clientPromise = null;
    });
    clientPromise = promise;
  }
  return clientPromise;
}

async function callJsonTool<T>(
  name: string,
  args: Record<string, unknown>
): Promise<T> {
  const client = await getClient();
  const result = await client.callTool({ name, arguments: args }, undefined, {
    timeout: CALL_TIMEOUT_MS,
  });
  if (result.isError) {
    throw new Error(`MCP tool ${name} returned an error result`);
  }
  const first = Array.isArray(result.content) ? result.content[0] : undefined;
  const text =
    first !== null &&
    typeof first === 'object' &&
    'text' in first &&
    typeof first.text === 'string'
      ? first.text
      : null;
  if (text === null) {
    throw new Error(`MCP tool ${name} returned no text content`);
  }
  return JSON.parse(text) as T;
}

function edgeFromUrns(edge: DataHubEdge): GraphEdge | null {
  const source = ID_BY_URN.get(edge.source);
  const target = ID_BY_URN.get(edge.target);
  if (!source || !target) return null;
  return { id: `${source}->${target}`, source, target };
}

function staticGraph(): LineageGraph {
  return { nodes: GRAPH_NODES, edges: GRAPH_EDGES, source: 'static' };
}

async function fetchNodes(ids: ReadonlySet<string>): Promise<GraphNode[]> {
  const { entities } = await callJsonTool<{ entities: DataHubEntity[] }>(
    'datahub_search_entities',
    { query: '' }
  );
  const byId = new Map<string, GraphNode>();
  for (const entity of entities) {
    const node = toGraphNode(entity);
    if (node) byId.set(node.id, node);
  }
  return GRAPH_NODES.filter((node) => ids.has(node.id))
    .map((node) => byId.get(node.id))
    .filter((node): node is GraphNode => node !== undefined);
}

export async function getLineage(
  nodeId: string,
  direction: 'upstream' | 'downstream' = 'upstream'
): Promise<LineageGraph> {
  const urn = URN_BY_ID.get(nodeId);
  if (!urn) return staticGraph();

  try {
    const lineage = await callJsonTool<{ edges: DataHubEdge[] }>(
      'datahub_get_lineage',
      { urn, direction }
    );
    const edges = lineage.edges
      .map(edgeFromUrns)
      .filter((edge): edge is GraphEdge => edge !== null);
    const reachable = new Set<string>([nodeId]);
    for (const edge of edges) {
      reachable.add(edge.source);
      reachable.add(edge.target);
    }
    const nodes = await fetchNodes(reachable);
    return { nodes, edges, source: 'datahub-mcp' };
  } catch {
    return staticGraph();
  }
}

export async function getFullGraph(): Promise<LineageGraph> {
  try {
    const targets = new Set(GRAPH_EDGES.map((edge) => edge.target));
    const rootIds = GRAPH_NODES.filter((node) => !targets.has(node.id)).map(
      (node) => node.id
    );

    const edgeById = new Map<string, GraphEdge>();
    for (const rootId of rootIds) {
      const urn = URN_BY_ID.get(rootId);
      if (!urn) continue;
      const lineage = await callJsonTool<{ edges: DataHubEdge[] }>(
        'datahub_get_lineage',
        { urn, direction: 'downstream' }
      );
      for (const edge of lineage.edges) {
        const converted = edgeFromUrns(edge);
        if (converted) edgeById.set(converted.id, converted);
      }
    }

    const nodeIds = new Set<string>(rootIds);
    for (const edge of edgeById.values()) {
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
    }
    const nodes = await fetchNodes(nodeIds);
    return { nodes, edges: [...edgeById.values()], source: 'datahub-mcp' };
  } catch {
    return staticGraph();
  }
}

export async function searchEntities(query: string): Promise<GraphNode[]> {
  try {
    const { entities } = await callJsonTool<{ entities: DataHubEntity[] }>(
      'datahub_search_entities',
      { query }
    );
    return entities
      .map(toGraphNode)
      .filter((node): node is GraphNode => node !== null);
  } catch {
    return [];
  }
}

export async function isMCPAvailable(): Promise<boolean> {
  try {
    const client = await getClient();
    await client.ping();
    return true;
  } catch {
    return false;
  }
}
