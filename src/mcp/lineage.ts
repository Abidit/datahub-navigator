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

const NODE_BY_ID = new Map<string, GraphNode>(
  GRAPH_NODES.map((node) => [node.id, node])
);

const DEFAULT_DEPTH = 20;

export interface LineageResult {
  nodes: DataHubNode[];
  edges: DataHubEdge[];
}

function lineageFromId(
  startId: string,
  direction: 'upstream' | 'downstream',
  depth: number
): LineageResult {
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

/** Mirrors the `datahub_get_lineage` MCP tool contract as a direct function call. */
export function lineageFromUrn(
  urn: string,
  direction: 'upstream' | 'downstream',
  depth?: number
): LineageResult | null {
  const id = ID_BY_URN.get(urn);
  if (!id) return null;
  return lineageFromId(id, direction, depth ?? DEFAULT_DEPTH);
}

/** Mirrors the `datahub_search_entities` MCP tool contract as a direct function call. */
export function searchEntitiesData(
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

/** Mirrors the `datahub_get_entity` MCP tool contract as a direct function call. */
export function entityByUrn(urn: string): DataHubEntity | null {
  const id = ID_BY_URN.get(urn);
  const node = id ? NODE_BY_ID.get(id) : undefined;
  return node ? toDataHubEntity(node) : null;
}
