// types/minigrid.ts

// ====================== CORE DATA TYPES ======================

export interface MiniGridEdge {
  start: MiniGridNode;
  end: MiniGridNode;
  lengthMeters: number;
  voltage: 'low' | 'high';
}

export interface MiniGridNode {
  index: number;
  name: string;
  lat: number;
  lng: number;
  type: 'source' | 'terminal' | 'pole' | 'info' | 'pme';
  // Set on poles added by drag-time pole insertion; only these may be auto-removed
  autoInserted?: boolean;
}

// ====================== SERVER / BACKEND CONTRACT TYPES ======================

export interface LengthConstraintsBase {
  poleToPoleMaxLength: number;
  poleToTerminalMaxLength: number;
  poleToTerminalMinLength: number;
}

export interface LengthConstraints {
  low: LengthConstraintsBase;
  high: LengthConstraintsBase;
}

interface Costs {
  poleCost: number;
  lowVoltageCostPerMeter: number;
  highVoltageCostPerMeter: number;
}

/**
 * Exact mirror of the Python SolverRequest Pydantic model.
 * Use this type for all API calls to /solve, /local_optimization, etc.
 */
export interface SolverRequest {
  solver: string;
  params: ParamValues; // matches Python Dict[str, Any]
  nodes: MiniGridNode[]; // reuse your existing type
  edges?: MiniGridEdge[]; // optional, defaults to []
  voltageLevel: 'low' | 'high';
  lengthConstraints: LengthConstraints;
  costs: Costs;
  usePoles?: boolean; // defaults to true in Python
  debug?: number; // defaults to 0
}

// ====================== COST TYPES ======================

export interface CostBreakdown {
  lowVoltageMeters: number;
  highVoltageMeters: number;
  totalMeters: number;
  lowWireCost: number;
  highWireCost: number;
  wireCost: number;
  poleCount: number;
  poleCost: number;
  pointCount: number;
  grandTotal: number;
  usedPoleCost?: number;
  usedLowCostPerMeter?: number;
  usedHighCostPerMeter?: number;
  solverTerminalCount?: number;
}

// ====================== SAVED RUNS ======================

export interface MiniGridRun {
  id: string;
  name?: string;
  createdAt: string;
  fileName?: string | null;
  miniGridNodes: MiniGridNode[];
  miniGridEdges: MiniGridEdge[];
  costBreakdown: CostBreakdown;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
  /** Absent on runs saved before limits were stored. */
  lengthConstraints?: LengthConstraints | null;
}

// ====================== SOLVER TYPES ======================

export type ParamValue = string | number | boolean;
export type ParamValues = Record<string, ParamValue>;

interface SolverParam {
  name: string;
  // Backend names first; the long forms are tolerated aliases
  type?:
    | 'int'
    | 'str'
    | 'bool'
    | 'float'
    | 'integer'
    | 'number'
    | 'boolean'
    | 'string';
  default: number | string | boolean;
  min?: number;
  max?: number;
  options?: string[];
  description?: string;
}

export interface SolverInfo {
  label: string;
  summary: string;
  how_it_works: string;
  best_for: string;
  speed: 'Fastest' | 'Moderate' | 'Slower';
  note?: string | null;
}

export interface Solvers {
  name: string;
  params: SolverParam[];
  info?: SolverInfo | null;
}
