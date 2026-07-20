'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChatPanel } from '@/components/ChatPanel';
import { GraphCanvas } from '@/components/GraphCanvas';
import { NodeDetail } from '@/components/NodeDetail';
import { useTraversal } from '@/hooks/useTraversal';
import type { GraphSource } from '@/lib/datahub';
import { GRAPH_EDGES, GRAPH_NODES } from '@/lib/graphData';
import type {
  ChatMessage,
  GraphEdge,
  GraphNode,
  TraversalStep,
} from '@/types/graph';

interface AgentApiResponse {
  steps?: TraversalStep[];
  answer?: string;
  error?: string;
}

interface GraphApiResponse {
  nodes?: GraphNode[];
  edges?: GraphEdge[];
  source?: GraphSource;
}

function createMessage(
  role: ChatMessage['role'],
  content: string,
  traversal?: TraversalStep[]
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    timestamp: Date.now(),
    traversal,
  };
}

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const {
    activeNodeIds,
    currentStep,
    isRunning,
    startTraversal,
    resetTraversal,
  } = useTraversal();
  const [currentTraversal, setCurrentTraversal] = useState<TraversalStep[]>([]);
  const [graph, setGraph] = useState<{
    nodes: GraphNode[];
    edges: GraphEdge[];
  }>({ nodes: GRAPH_NODES, edges: GRAPH_EDGES });
  const [graphSource, setGraphSource] = useState<GraphSource | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch('/api/graph');
        const payload = (await response.json()) as GraphApiResponse;
        if (cancelled || !response.ok || !payload.nodes || !payload.edges) {
          if (!cancelled) setGraphSource('static');
          return;
        }
        setGraph({ nodes: payload.nodes, edges: payload.edges });
        setGraphSource(payload.source ?? 'static');
      } catch {
        if (!cancelled) setGraphSource('static');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = useCallback(
    async (query: string) => {
      setMessages((prev) => [...prev, createMessage('user', query)]);
      setIsLoading(true);
      setAnswer('');
      setCurrentTraversal([]);
      resetTraversal();

      try {
        const response = await fetch('/api/agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        const payload = (await response.json()) as AgentApiResponse;

        if (!response.ok || !payload.steps) {
          throw new Error(
            payload.error ?? `Request failed (${response.status})`
          );
        }

        setMessages((prev) => [
          ...prev,
          createMessage(
            'agent',
            'Traversing your data stack...',
            payload.steps
          ),
        ]);
        setCurrentTraversal(payload.steps);
        startTraversal(payload.steps);
        setAnswer(payload.answer ?? '');
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Something went wrong';
        setMessages((prev) => [...prev, createMessage('agent', message)]);
      } finally {
        setIsLoading(false);
      }
    },
    [resetTraversal, startTraversal]
  );

  return (
    <div className="flex h-screen w-screen bg-[#0A0A0A]">
      <aside className="w-[320px] shrink-0 border-[#333] border-r">
        <ChatPanel
          messages={messages}
          isLoading={isLoading}
          onSubmit={handleSubmit}
          activeStep={currentStep}
          currentTraversal={currentTraversal}
          answer={answer}
          isRunning={isRunning}
        >
          <NodeDetail
            node={selectedNode}
            onClose={() => setSelectedNode(null)}
          />
        </ChatPanel>
      </aside>
      <main className="relative min-w-0 flex-1">
        {graphSource && (
          <div className="absolute top-3 right-3 z-10 rounded-full border border-[#333] bg-[#111] px-2.5 py-1 font-mono text-[10px]">
            {graphSource === 'datahub-mcp' ? (
              <span className="text-[#10B981]">● DataHub MCP</span>
            ) : (
              <span className="text-[#555]">● Demo Mode</span>
            )}
          </div>
        )}
        <GraphCanvas
          nodes={graph.nodes}
          edges={graph.edges}
          activeNodeIds={activeNodeIds}
          isTraversing={isRunning}
          onNodeClick={setSelectedNode}
        />
      </main>
    </div>
  );
}
