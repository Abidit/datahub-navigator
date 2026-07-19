'use client';

import type { ReactNode } from 'react';
import { AnimationEngine } from '@/components/AnimationEngine';
import { ChatInput } from '@/components/ChatInput';
import type { ChatMessage, TraversalStep } from '@/types/graph';

const PRESET_QUERIES = [
  'What breaks if raw_users is dropped?',
  'Show me the path to exec_dashboard',
  'Which tables contain PII data?',
];

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSubmit: (query: string) => void;
  activeStep: number;
  currentTraversal: TraversalStep[];
  answer: string;
  isRunning: boolean;
  children?: ReactNode;
}

export function ChatPanel({
  messages,
  isLoading,
  onSubmit,
  activeStep,
  currentTraversal,
  answer,
  isRunning,
  children,
}: ChatPanelProps) {
  const showEngine = isRunning || answer !== '';
  const lastAgentIndex = messages.findLastIndex(
    (message) => message.role === 'agent'
  );

  return (
    <div className="flex h-full flex-col">
      <header className="px-4 pt-4 pb-3">
        <h1 className="font-bold text-[15px] text-white">DataHub Navigator</h1>
        <p className="mt-0.5 text-[11px] text-[#555]">
          Ask anything about your data stack
        </p>
      </header>

      {children}

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-2">
        {messages.map((message, index) => (
          <div key={message.id} className="flex flex-col gap-3">
            {message.role === 'user' ? (
              <div className="max-w-[85%] self-end rounded-2xl bg-[#1d4ed8] px-2.5 py-1 text-[12px] text-white">
                {message.content}
              </div>
            ) : (
              <div className="max-w-[85%] self-start rounded-lg bg-[#161616] px-3 py-1.5 text-[13px] text-white">
                {message.content}
              </div>
            )}
            {index === lastAgentIndex && showEngine && (
              <AnimationEngine
                steps={currentTraversal}
                currentStep={activeStep}
                answer={answer}
                isRunning={isRunning}
              />
            )}
          </div>
        ))}
      </div>

      <div className="px-4 pt-2 pb-4">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {PRESET_QUERIES.map((query) => (
            <button
              key={query}
              type="button"
              disabled={isLoading}
              onClick={() => onSubmit(query)}
              className="rounded border border-[#444] bg-[#161616] px-1.5 py-0.5 text-[10px] text-white transition-colors hover:bg-[#222] disabled:opacity-50"
            >
              {query}
            </button>
          ))}
        </div>
        <ChatInput onSubmit={onSubmit} isLoading={isLoading} />
      </div>
    </div>
  );
}
