import type { GraphSource } from '@/lib/datahub';
import {
  getFullGraph,
  isDataHubConfigured,
  isMCPAvailable,
} from '@/lib/datahub';

export async function GET(): Promise<Response> {
  const { nodes, edges } = await getFullGraph();
  const source: GraphSource =
    isDataHubConfigured() && (await isMCPAvailable())
      ? 'datahub-mcp'
      : 'static';
  return Response.json({ nodes, edges, source });
}
