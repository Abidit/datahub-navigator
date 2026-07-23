import { GRAPH_EDGES, GRAPH_NODES } from '@/lib/graphData';
import type {
  AgentResponse,
  GraphNode,
  HighlightType,
  NodeType,
} from '@/types/graph';

const NODE_BY_ID = new Map<string, GraphNode>(
  GRAPH_NODES.map((node) => [node.id, node])
);
const ALL_TAGS = [...new Set(GRAPH_NODES.flatMap((node) => node.tags))];
const GENERIC_ID_TOKENS = new Set(['raw', 'etl', 'v1', 'v2', 'v3']);
const TYPE_SYNONYMS: Record<NodeType, string[]> = {
  table: ['table', 'dataset'],
  pipeline: ['pipeline', 'job', 'dag'],
  ml_model: ['model', 'ml'],
  dashboard: ['dashboard'],
};
const MIN_TOKEN_SCORE = 2;

function humanType(type: NodeType): string {
  return type === 'ml_model' ? 'ML model' : type;
}

// BFS from startId; returns ids in visit order, startId first.
function traverse(
  startId: string,
  direction: 'upstream' | 'downstream'
): string[] {
  const visited = new Set<string>([startId]);
  const order: string[] = [startId];
  let frontier = [startId];

  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const edge of GRAPH_EDGES) {
        const matches =
          direction === 'downstream' ? edge.source === id : edge.target === id;
        if (!matches) continue;
        const neighbor = direction === 'downstream' ? edge.target : edge.source;
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          order.push(neighbor);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }
  return order;
}

// Shortest directed path fromId -> toId, or null if unreachable.
function shortestPath(fromId: string, toId: string): string[] | null {
  if (fromId === toId) return [fromId];
  const visited = new Set<string>([fromId]);
  const queue: string[][] = [[fromId]];

  while (queue.length > 0) {
    const path = queue.shift() as string[];
    const last = path[path.length - 1];
    for (const edge of GRAPH_EDGES) {
      if (edge.source !== last || visited.has(edge.target)) continue;
      const nextPath = [...path, edge.target];
      if (edge.target === toId) return nextPath;
      visited.add(edge.target);
      queue.push(nextPath);
    }
  }
  return null;
}

// Nearest upstream root (no incoming edges) -> ... -> targetId, via BFS on incoming edges.
function pathToTarget(targetId: string): string[] {
  const cameFrom = new Map<string, string>();
  const visited = new Set<string>([targetId]);
  const queue: string[] = [targetId];
  let root = targetId;

  while (queue.length > 0) {
    const current = queue.shift() as string;
    const incoming = GRAPH_EDGES.filter((edge) => edge.target === current);
    if (incoming.length === 0) {
      root = current;
      break;
    }
    for (const edge of incoming) {
      if (!visited.has(edge.source)) {
        visited.add(edge.source);
        cameFrom.set(edge.source, current);
        queue.push(edge.source);
      }
    }
  }

  const path = [root];
  let node = root;
  while (node !== targetId) {
    const next = cameFrom.get(node);
    if (!next) break;
    path.push(next);
    node = next;
  }
  return path;
}

interface NodeMatch {
  node: GraphNode;
  score: number;
  position: number;
}

function findNodeMatches(queryLower: string): NodeMatch[] {
  const matches: NodeMatch[] = [];

  for (const node of GRAPH_NODES) {
    const idLower = node.id.toLowerCase();
    const humanized = idLower.replace(/_/g, ' ');

    const exactPos = queryLower.indexOf(idLower);
    if (exactPos !== -1) {
      matches.push({ node, score: 100, position: exactPos });
      continue;
    }

    const humanPos = queryLower.indexOf(humanized);
    if (humanPos !== -1) {
      matches.push({ node, score: 90, position: humanPos });
      continue;
    }

    let tokenScore = 0;
    let firstPos = -1;
    for (const token of node.id.split('_')) {
      const idx = queryLower.indexOf(token);
      if (idx === -1) continue;
      tokenScore += GENERIC_ID_TOKENS.has(token) ? 1 : 2;
      if (firstPos === -1 || idx < firstPos) firstPos = idx;
    }
    for (const synonym of TYPE_SYNONYMS[node.type]) {
      const idx = queryLower.indexOf(synonym);
      if (idx === -1) continue;
      tokenScore += 1;
      if (firstPos === -1 || idx < firstPos) firstPos = idx;
    }

    if (tokenScore >= MIN_TOKEN_SCORE) {
      matches.push({ node, score: tokenScore, position: firstPos });
    }
  }

  return matches;
}

function bestMatch(queryLower: string): GraphNode | null {
  const matches = findNodeMatches(queryLower);
  if (matches.length === 0) return null;
  matches.sort((a, b) => b.score - a.score);
  return matches[0].node;
}

function orderedMatches(queryLower: string, minScore: number): GraphNode[] {
  const matches = findNodeMatches(queryLower).filter(
    (m) => m.score >= minScore
  );
  const seen = new Set<string>();
  const ordered: GraphNode[] = [];
  for (const match of matches.sort((a, b) => a.position - b.position)) {
    if (seen.has(match.node.id)) continue;
    seen.add(match.node.id);
    ordered.push(match.node);
  }
  return ordered;
}

function narrativeFor(node: GraphNode, index: number): string {
  const prefix = index === 0 ? '' : 'Then ';
  return `${prefix}${node.label} (${humanType(node.type)}): ${node.description}`;
}

function buildResponse(
  ids: string[],
  answer: string,
  highlight_type: HighlightType
): AgentResponse {
  const traversal = ids.filter((id) => NODE_BY_ID.has(id));
  const narrative = traversal.map((id, index) =>
    narrativeFor(NODE_BY_ID.get(id) as GraphNode, index)
  );
  return { traversal, narrative, answer, highlight_type };
}

function fallbackResponse(): AgentResponse {
  return {
    traversal: [],
    narrative: [],
    answer:
      'I couldn\'t match that to a known entity or question shape. Try naming a table, pipeline, model, or dashboard directly — e.g. "What breaks if raw_users is dropped?"',
    highlight_type: 'info',
  };
}

function detectTag(queryLower: string): string | null {
  const sorted = [...ALL_TAGS].sort((a, b) => b.length - a.length);
  for (const tag of sorted) {
    const pattern = new RegExp(
      `\\b${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
      'i'
    );
    if (pattern.test(queryLower)) return tag;
  }
  return null;
}

function detectTypeFilter(queryLower: string): NodeType | null {
  if (/\btables?\b/.test(queryLower)) return 'table';
  if (/\bpipelines?\b|\bjobs?\b/.test(queryLower)) return 'pipeline';
  if (/\bmodels?\b/.test(queryLower)) return 'ml_model';
  if (/\bdashboards?\b/.test(queryLower)) return 'dashboard';
  return null;
}

function resolveTagQuery(queryLower: string): AgentResponse {
  const tag = detectTag(queryLower);
  if (!tag) return fallbackResponse();
  const typeFilter = detectTypeFilter(queryLower);
  const matches = GRAPH_NODES.filter(
    (node) =>
      node.tags.some((t) => t.toLowerCase() === tag.toLowerCase()) &&
      (!typeFilter || node.type === typeFilter)
  );
  if (matches.length === 0) {
    return buildResponse(
      [],
      `No ${typeFilter ? `${typeFilter} ` : ''}nodes are tagged "${tag}".`,
      'info'
    );
  }
  const names = matches.map((node) => node.label).join(', ');
  const sensitive = ['pii', 'gdpr', 'pci'].includes(tag.toLowerCase());
  return buildResponse(
    matches.map((node) => node.id),
    `${matches.length} node${matches.length === 1 ? '' : 's'} tagged "${tag}": ${names}.`,
    sensitive ? 'warning' : 'info'
  );
}

function resolveImpactQuery(queryLower: string): AgentResponse {
  const target = bestMatch(queryLower);
  if (!target) return fallbackResponse();
  const ids = traverse(target.id, 'downstream');
  const affected = ids.slice(1);
  if (affected.length === 0) {
    return buildResponse(
      ids,
      `Dropping ${target.label} has no downstream dependents — nothing else in the graph reads from it.`,
      'info'
    );
  }
  const names = affected
    .map((id) => NODE_BY_ID.get(id)?.label ?? id)
    .join(', ');
  const hitsDashboard = affected.some(
    (id) => NODE_BY_ID.get(id)?.type === 'dashboard'
  );
  return buildResponse(
    ids,
    `Dropping ${target.label} would break ${affected.length} downstream node${affected.length === 1 ? '' : 's'}: ${names}.`,
    hitsDashboard ? 'error' : 'warning'
  );
}

function resolvePathQuery(queryLower: string): AgentResponse {
  const strongMatches = orderedMatches(queryLower, 90);
  if (strongMatches.length >= 2) {
    const [from, to] = strongMatches;
    const forward = shortestPath(from.id, to.id);
    const path = forward ?? shortestPath(to.id, from.id);
    if (!path) {
      return buildResponse(
        [from.id, to.id],
        `No direct lineage path exists between ${from.label} and ${to.label}.`,
        'warning'
      );
    }
    const names = path.map((id) => NODE_BY_ID.get(id)?.label ?? id).join(' → ');
    return buildResponse(path, `Path: ${names}.`, 'info');
  }

  const target = bestMatch(queryLower);
  if (!target) return fallbackResponse();
  const path = pathToTarget(target.id);
  const names = path.map((id) => NODE_BY_ID.get(id)?.label ?? id).join(' → ');
  return buildResponse(path, `Path to ${target.label}: ${names}.`, 'info');
}

function resolveOwnershipFeedingQuery(queryLower: string): AgentResponse {
  const target = bestMatch(queryLower);
  if (!target) return fallbackResponse();
  const ids = traverse(target.id, 'upstream').reverse();
  const owners = [...new Set(ids.map((id) => NODE_BY_ID.get(id)?.owner ?? ''))];
  return buildResponse(
    ids,
    `Data feeding ${target.label} is owned by: ${owners.join(', ')}.`,
    'info'
  );
}

function resolveOwnershipDirectQuery(queryLower: string): AgentResponse {
  const target = bestMatch(queryLower);
  if (!target) return fallbackResponse();
  return buildResponse(
    [target.id],
    `${target.label} is owned by ${target.owner}.`,
    'info'
  );
}

function resolveFeedsQuery(queryLower: string): AgentResponse {
  const target = bestMatch(queryLower);
  if (!target) return fallbackResponse();
  const ids = traverse(target.id, 'upstream').reverse();
  const sources = ids.slice(0, -1);
  if (sources.length === 0) {
    return buildResponse(
      ids,
      `${target.label} has no upstream dependencies — it's a raw source.`,
      'info'
    );
  }
  const names = sources
    .map((id) => NODE_BY_ID.get(id)?.label ?? id)
    .join(' → ');
  return buildResponse(ids, `${target.label} is built from: ${names}.`, 'info');
}

function resolveOverviewQuery(queryLower: string): AgentResponse {
  const target = bestMatch(queryLower);
  if (!target) return fallbackResponse();
  return buildResponse(
    [target.id],
    `${target.label} (${humanType(target.type)}), owned by ${target.owner}. ${target.description}`,
    'info'
  );
}

export function resolveQuery(query: string): AgentResponse {
  const queryLower = query.toLowerCase();

  if (
    /\bwhich\b/.test(queryLower) &&
    /\btables?\b|\bnodes?\b|\bpipelines?\b|\bdashboards?\b|\bmodels?\b/.test(
      queryLower
    ) &&
    detectTag(queryLower)
  ) {
    return resolveTagQuery(queryLower);
  }

  if (
    /\bbreak(s|ing)?\b|\bdrop(ped|ping)?\b|\bremov(e|ed|ing)\b|\bdelet(e|ed|ing)\b/.test(
      queryLower
    )
  ) {
    return resolveImpactQuery(queryLower);
  }

  if (/\bpath\b|\btrace\b/.test(queryLower)) {
    return resolvePathQuery(queryLower);
  }

  if (/\bwho owns?\b/.test(queryLower) && /\bfeed(s|ing)?\b/.test(queryLower)) {
    return resolveOwnershipFeedingQuery(queryLower);
  }

  if (/\bwho owns?\b|\bowner\b|\bowned by\b/.test(queryLower)) {
    return resolveOwnershipDirectQuery(queryLower);
  }

  if (
    /\bfeeds?\b|\bfeeding\b|\bupstream\b|\btrained on\b|\bsources?\b|\bbuilt from\b|\bderived from\b/.test(
      queryLower
    )
  ) {
    return resolveFeedsQuery(queryLower);
  }

  if (bestMatch(queryLower)) {
    return resolveOverviewQuery(queryLower);
  }

  return fallbackResponse();
}
