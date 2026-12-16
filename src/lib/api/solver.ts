import type {
  MiniGridEdge,
  MiniGridNode,
  SolverRequest,
} from '@/types/minigrid';
import { apiRequest } from './client';

export interface SolverResponse {
  error?: string;
  nodes?: MiniGridNode[];
  edges?: MiniGridEdge[];
  totalLowVoltageMeters?: number;
  totalHighVoltageMeters?: number;
  numPolesUsed?: number;
  poleCostEstimate?: number;
  lowWireCostEstimate?: number;
  highWireCostEstimate?: number;
  totalWireCostEstimate?: number;
  totalCostEstimate?: number;
  pointCount?: number;
  usedCosts?: {
    poleCost?: number;
    lowVoltageCostPerMeter?: number;
    highVoltageCostPerMeter?: number;
  };
}

export const solve = (payload: SolverRequest) =>
  apiRequest<SolverResponse>('/api/solver/solve', {
    method: 'POST',
    body: payload,
    fallbackError: 'Solve failed',
  });

export const localOptimize = (payload: SolverRequest) =>
  apiRequest<SolverResponse>('/api/solver/local_optimization', {
    method: 'POST',
    body: payload,
    fallbackError: 'Local optimization failed',
  });

export const fetchSolvers = () =>
  apiRequest<unknown>(`/api/solver/solvers?t=${Date.now()}`, {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
