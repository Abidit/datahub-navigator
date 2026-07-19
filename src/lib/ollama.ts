import type { GraphNode, OllamaResponse } from '@/types/graph';

const OLLAMA_URL = 'http://localhost:11434';
const MODEL = 'llama3';

interface OllamaChatPayload {
  message?: { content?: unknown };
}

function buildSystemPrompt(nodes: GraphNode[]): string {
  const catalog = nodes
    .map(
      (node) =>
        `- ${node.id} (${node.type}): ${node.description} [owner: ${node.owner}, tags: ${node.tags.join(', ')}]`
    )
    .join('\n');

  return [
    'You are a data lineage navigator for a DataHub graph.',
    'Answer the user query by planning a step-by-step traversal of the graph.',
    '',
    'Graph nodes:',
    catalog,
    '',
    'Rules:',
    '- Respond with valid JSON only. No preamble, no markdown fences, no trailing text.',
    '- "traversal" may only contain node IDs from the list above, in visit order.',
    '- "narrative" must have exactly one entry per traversal step, explaining that step.',
    '- Return exactly this shape:',
    '{',
    '  "traversal": ["node_id_1", "node_id_2"],',
    '  "narrative": ["step explanation 1", "step explanation 2"],',
    '  "answer": "final answer",',
    '  "highlight_type": "info" | "warning" | "error"',
    '}',
  ].join('\n');
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function parseOllamaResponse(content: string): OllamaResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Model returned invalid JSON — try again');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Model returned invalid JSON — try again');
  }

  const candidate = parsed as Record<string, unknown>;
  const { traversal, narrative, answer, highlight_type } = candidate;

  if (
    !isStringArray(traversal) ||
    !isStringArray(narrative) ||
    typeof answer !== 'string' ||
    (highlight_type !== 'info' &&
      highlight_type !== 'warning' &&
      highlight_type !== 'error')
  ) {
    throw new Error('Model returned invalid JSON — try again');
  }

  return { traversal, narrative, answer, highlight_type };
}

export async function queryOllama(
  userQuery: string,
  nodes: GraphNode[]
): Promise<OllamaResponse> {
  let response: Response;
  try {
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: buildSystemPrompt(nodes) },
          { role: 'user', content: userQuery },
        ],
      }),
    });
  } catch {
    throw new Error('Ollama not running — start with: ollama serve');
  }

  if (!response.ok) {
    throw new Error('Ollama not running — start with: ollama serve');
  }

  const payload = (await response.json()) as OllamaChatPayload;
  const content = payload.message?.content;

  if (typeof content !== 'string') {
    throw new Error('Model returned invalid JSON — try again');
  }

  return parseOllamaResponse(content);
}

export async function isOllamaRunning(): Promise<boolean> {
  try {
    const response = await fetch(OLLAMA_URL, { method: 'HEAD' });
    return response.ok;
  } catch {
    return false;
  }
}
