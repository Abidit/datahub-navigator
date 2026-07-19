'use client';

import { useCallback, useState } from 'react';
import { ChatPanel } from '@/components/ChatPanel';
import { GraphCanvas } from '@/components/GraphCanvas';
import { NodeDetail } from '@/components/NodeDetail';
import { useTraversal } from '@/hooks/useTraversal';
import { GRAPH_EDGES, GRAPH_NODES } from '@/lib/graphData';
import type { ChatMessage, GraphNode, TraversalStep } from '@/types/graph';

interface AgentApiResponse {
  steps?: TraversalStep[];
  answer?: string;
  error?: string;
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
      <main className="min-w-0 flex-1">
        <GraphCanvas
          nodes={GRAPH_NODES}
          edges={GRAPH_EDGES}
          activeNodeIds={activeNodeIds}
          isTraversing={isRunning}
          onNodeClick={setSelectedNode}
        />
      </main>
    </div>
  );
}
