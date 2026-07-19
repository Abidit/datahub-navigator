'use client';

import { motion } from 'framer-motion';
import type { TraversalStep } from '@/types/graph';

interface AnimationEngineProps {
  steps: TraversalStep[];
  currentStep: number;
  answer: string;
  isRunning: boolean;
}

export function AnimationEngine({
  steps,
  currentStep,
  answer,
  isRunning,
}: AnimationEngineProps) {
  const visibleSteps = steps.slice(0, currentStep);
  const showThinking = isRunning && visibleSteps.length === 0;
  const showAnswer = !isRunning && answer !== '';

  return (
    <div className="flex flex-col gap-2 overflow-y-auto">
      {showThinking && (
        <motion.div
          className="text-[#888] text-[13px]"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.2, repeat: Number.POSITIVE_INFINITY }}
        >
          Agent is thinking...
        </motion.div>
      )}
      {visibleSteps.map((step, index) => {
        const isActive = index === currentStep - 1;
        return (
          <motion.div
            key={`${step.nodeId}-${step.narrative}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-start gap-2"
          >
            <motion.span
              className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                isActive ? 'bg-[#3B82F6]' : 'bg-[#3B82F6]/40'
              }`}
              animate={
                isActive
                  ? { scale: [1, 1.4, 1], opacity: [1, 0.7, 1] }
                  : { scale: 1, opacity: 1 }
              }
              transition={
                isActive
                  ? { duration: 0.9, repeat: Number.POSITIVE_INFINITY }
                  : { duration: 0.2 }
              }
            />
            <span
              className={`text-[13px] leading-5 transition-colors ${
                isActive ? 'text-white' : 'text-[#666]'
              }`}
            >
              {step.narrative}
            </span>
          </motion.div>
        );
      })}
      {showAnswer && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mt-2 rounded-md border-[#3B82F6] border-l-[3px] bg-[#1a1a1a] p-3 text-[13px] text-white leading-5"
        >
          {answer}
        </motion.div>
      )}
    </div>
  );
}
