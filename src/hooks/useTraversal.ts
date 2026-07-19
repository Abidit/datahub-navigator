'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TraversalStep } from '@/types/graph';

interface TraversalState {
  activeNodeIds: string[];
  currentStep: number;
  isRunning: boolean;
  narrative: string[];
}

const INITIAL_STATE: TraversalState = {
  activeNodeIds: [],
  currentStep: 0,
  isRunning: false,
  narrative: [],
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useTraversal() {
  const [state, setState] = useState<TraversalState>(INITIAL_STATE);
  const runIdRef = useRef(0);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
    };
  }, []);

  const startTraversal = useCallback((steps: TraversalStep[]) => {
    const runId = ++runIdRef.current;
    setState({ ...INITIAL_STATE, isRunning: true });

    const run = async () => {
      for (const [index, step] of steps.entries()) {
        await wait(step.delay);
        if (runIdRef.current !== runId) return;
        setState((prev) => ({
          ...prev,
          activeNodeIds: [...prev.activeNodeIds, step.nodeId],
          currentStep: index + 1,
          narrative: [...prev.narrative, step.narrative],
        }));
      }
      if (runIdRef.current === runId) {
        setState((prev) => ({ ...prev, isRunning: false }));
      }
    };

    void run();
  }, []);

  const resetTraversal = useCallback(() => {
    runIdRef.current += 1;
    setState(INITIAL_STATE);
  }, []);

  return { ...state, startTraversal, resetTraversal };
}
