import { GRAPH_NODES } from '@/lib/graphData';
import { queryOllama } from '@/lib/ollama';
import type { TraversalStep } from '@/types/graph';

const STEP_DELAY_MS = 600;

export async function POST(request: Request): Promise<Response> {
  let query: unknown;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    query = body.query;
  } catch {
    query = undefined;
  }

  if (typeof query !== 'string' || query.trim() === '') {
    return Response.json(
      { error: 'query must be a non-empty string' },
      { status: 400 }
    );
  }

  try {
    const result = await queryOllama(query, GRAPH_NODES);
    const steps: TraversalStep[] = result.traversal.map((nodeId, index) => ({
      nodeId,
      narrative: result.narrative[index] ?? '',
      delay: index === 0 ? 0 : STEP_DELAY_MS,
    }));

    return Response.json({
      steps,
      answer: result.answer,
      highlight_type: result.highlight_type,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const status = message.startsWith('Ollama not running') ? 503 : 500;
    return Response.json({ error: message }, { status });
  }
}
