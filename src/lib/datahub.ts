import { GRAPH_EDGES, GRAPH_NODES } from '@/lib/graphData';
import { lineageFromUrn, searchEntitiesData } from '@/mcp/lineage';
import type { DataHubEdge } from '@/mcp/urn';
import { ID_BY_URN, toGraphNode, URN_BY_ID } from '@/mcp/urn';
import type { GraphEdge, GraphNode } from '@/types/graph';

export type GraphSource = 'datahub-mcp' | 'static';

export interface LineageGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  source: GraphSource;
}

export function isDataHubConfigured(): boolean {
  return Boolean(process.env.DATAHUB_GMS_URL);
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

function nodesFromIds(ids: ReadonlySet<string>): GraphNode[] {
  const entities = searchEntitiesData('');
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
    const lineage = lineageFromUrn(urn, direction);
    if (!lineage) return staticGraph();
    const edges = lineage.edges
      .map(edgeFromUrns)
      .filter((edge): edge is GraphEdge => edge !== null);
    const reachable = new Set<string>([nodeId]);
    for (const edge of edges) {
      reachable.add(edge.source);
      reachable.add(edge.target);
    }
    const nodes = nodesFromIds(reachable);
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
      const lineage = lineageFromUrn(urn, 'downstream');
      if (!lineage) continue;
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
    const nodes = nodesFromIds(nodeIds);
    return { nodes, edges: [...edgeById.values()], source: 'datahub-mcp' };
  } catch {
    return staticGraph();
  }
}

export async function searchEntities(query: string): Promise<GraphNode[]> {
  try {
    const entities = searchEntitiesData(query);
    return entities
      .map(toGraphNode)
      .filter((node): node is GraphNode => node !== null);
  } catch {
    return [];
  }
}
