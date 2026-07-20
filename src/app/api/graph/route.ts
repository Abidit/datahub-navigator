import { getFullGraph } from '@/lib/datahub';

export async function GET(): Promise<Response> {
  const { nodes, edges, source } = await getFullGraph();
  return Response.json({ nodes, edges, source });
}
