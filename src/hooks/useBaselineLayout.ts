import { useCallback, useState } from 'react';

import type {
  CostBreakdown,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';

/** The solver-produced (or loaded) layout that "Baseline" restores. */
export interface BaselineLayout {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  costBreakdown: CostBreakdown;
  solverOriginalCost: number;
}

export function useBaselineLayout() {
  const [baselineLayout, setBaselineLayout] = useState<BaselineLayout | null>(
    null
  );

  // Deep-copied so later in-place edits can never alter the baseline.
  const captureBaseline = useCallback((layout: BaselineLayout) => {
    setBaselineLayout(JSON.parse(JSON.stringify(layout)));
  }, []);

  const clearBaseline = useCallback(() => setBaselineLayout(null), []);

  return {
    baselineLayout,
    setBaselineLayout,
    captureBaseline,
    clearBaseline,
  };
}
