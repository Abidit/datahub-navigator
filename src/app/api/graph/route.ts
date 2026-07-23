import type { GraphSource } from '@/lib/datahub';
import { getFullGraph, isDataHubConfigured } from '@/lib/datahub';

export async function GET(): Promise<Response> {
  const { nodes, edges } = await getFullGraph();
  const source: GraphSource = isDataHubConfigured() ? 'datahub-mcp' : 'static';
  return Response.json({ nodes, edges, source });
}
