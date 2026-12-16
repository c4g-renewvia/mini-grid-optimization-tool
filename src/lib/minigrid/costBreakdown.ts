import type {
  CostBreakdown,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';

interface UnitCosts {
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
}

export const createEmptyCostBreakdown = (): CostBreakdown => ({
  lowVoltageMeters: 0,
  highVoltageMeters: 0,
  totalMeters: 0,
  lowWireCost: 0,
  highWireCost: 0,
  wireCost: 0,
  poleCount: 0,
  poleCost: 0,
  pointCount: 0,
  grandTotal: 0,
});

// Rebuilds the breakdown from scratch so it can never drift from the graph.
export function computeCostBreakdown(
  nodes: MiniGridNode[],
  edges: MiniGridEdge[],
  { poleCost, lowVoltageCost, highVoltageCost }: UnitCosts,
  solverTerminalCount?: number
): CostBreakdown {
  let lowVoltageMeters = 0;
  let highVoltageMeters = 0;
  edges.forEach((edge) => {
    if (edge.voltage === 'low') lowVoltageMeters += edge.lengthMeters || 0;
    else highVoltageMeters += edge.lengthMeters || 0;
  });

  const poleCount = nodes.filter((n) => n.type === 'pole').length;
  const lowWireCost = lowVoltageMeters * lowVoltageCost;
  const highWireCost = highVoltageMeters * highVoltageCost;
  const wireCost = lowWireCost + highWireCost;
  const totalPoleCost = poleCount * poleCost;

  return {
    solverTerminalCount,
    lowVoltageMeters,
    highVoltageMeters,
    totalMeters: lowVoltageMeters + highVoltageMeters,
    lowWireCost,
    highWireCost,
    wireCost,
    poleCount,
    poleCost: totalPoleCost,
    pointCount: nodes.length,
    grandTotal: wireCost + totalPoleCost,
  };
}
