import type { SolverResponse } from '@/lib/api/solver';
import type {
  CostBreakdown,
  LengthConstraints,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';

/** Edge shape returned by the solver API, with defaults applied. */
export function normalizeSolverEdges(
  edges: MiniGridEdge[] | undefined
): MiniGridEdge[] {
  return (edges || []).map((e) => ({
    start: e.start as MiniGridNode,
    end: e.end as MiniGridNode,
    lengthMeters: e.lengthMeters ?? 0,
    voltage: e.voltage ?? 'low',
  }));
}

/** Cost breakdown for solver responses that only carry the backend's totals. */
export function costBreakdownFromSolverResponse(
  data: SolverResponse,
  pointCount: number,
  solverTerminalCount: number | undefined
): CostBreakdown {
  return {
    solverTerminalCount,
    lowVoltageMeters: data.totalLowVoltageMeters || 0,
    highVoltageMeters: data.totalHighVoltageMeters || 0,
    totalMeters:
      (data.totalLowVoltageMeters || 0) + (data.totalHighVoltageMeters || 0),
    lowWireCost: data.lowWireCostEstimate || 0,
    highWireCost: data.highWireCostEstimate || 0,
    wireCost: data.totalWireCostEstimate || 0,
    poleCount: data.numPolesUsed || 0,
    poleCost: data.poleCostEstimate || 0,
    pointCount,
    grandTotal: data.totalCostEstimate || 0,
  };
}

export interface LengthLimitValues {
  lowVoltagePoleToPoleMaxLength: number;
  lowVoltagePoleToTerminalMaxLength: number;
  lowVoltagePoleToTerminalMinLength: number;
  highVoltagePoleToPoleLengthConstraint: number;
  highVoltagePoleToTerminalMaxLength: number;
  highVoltagePoleToTerminalMinLength: number;
}

export function toLengthConstraints(v: LengthLimitValues): LengthConstraints {
  return {
    low: {
      poleToPoleMaxLength: v.lowVoltagePoleToPoleMaxLength,
      poleToTerminalMaxLength: v.lowVoltagePoleToTerminalMaxLength,
      poleToTerminalMinLength: v.lowVoltagePoleToTerminalMinLength,
    },
    high: {
      poleToPoleMaxLength: v.highVoltagePoleToPoleLengthConstraint,
      poleToTerminalMaxLength: v.highVoltagePoleToTerminalMaxLength,
      poleToTerminalMinLength: v.highVoltagePoleToTerminalMinLength,
    },
  };
}
