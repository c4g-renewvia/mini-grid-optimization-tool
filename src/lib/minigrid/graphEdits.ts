import type {
  CostBreakdown,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';
import { computeCostBreakdown } from './costBreakdown';

export interface UnitCosts {
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
}

export interface GraphLayout {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  costBreakdown: CostBreakdown;
}

/** Removes a node and every edge touching it, then reprices the layout. */
export function removePoint(
  layout: GraphLayout,
  pointName: string,
  costs: UnitCosts
): GraphLayout {
  const nodes = layout.nodes.filter((n) => n.name !== pointName);
  const remaining = new Set(nodes.map((n) => n.name));
  const edges = layout.edges.filter(
    (e) => remaining.has(e.start.name) && remaining.has(e.end.name)
  );

  return {
    nodes,
    edges,
    costBreakdown: computeCostBreakdown(
      nodes,
      edges,
      {
        poleCost: costs.poleCost || 0,
        lowVoltageCost: costs.lowVoltageCost || 0,
        highVoltageCost: costs.highVoltageCost || 0,
      },
      layout.costBreakdown.solverTerminalCount
    ),
  };
}

const sameEdge = (a: MiniGridEdge, b: MiniGridEdge) =>
  (a.start.name === b.start.name && a.end.name === b.end.name) ||
  (a.start.name === b.end.name && a.end.name === b.start.name);

/** Removes an edge (in either direction) and subtracts its wire cost. */
export function removeEdge(
  layout: GraphLayout,
  target: MiniGridEdge,
  costs: UnitCosts
): GraphLayout {
  const edges = layout.edges.filter((e) => !sameEdge(e, target));

  const isLow = target.voltage === 'low';
  const meters = target.lengthMeters;
  const wire = meters * (isLow ? costs.lowVoltageCost : costs.highVoltageCost);
  const cb = layout.costBreakdown;

  return {
    nodes: layout.nodes,
    edges,
    costBreakdown: {
      ...cb,
      lowVoltageMeters: cb.lowVoltageMeters - (isLow ? meters : 0),
      highVoltageMeters: cb.highVoltageMeters - (isLow ? 0 : meters),
      totalMeters: cb.totalMeters - meters,
      lowWireCost: cb.lowWireCost - (isLow ? wire : 0),
      highWireCost: cb.highWireCost - (isLow ? 0 : wire),
      wireCost: cb.wireCost - wire,
      grandTotal: cb.grandTotal - wire,
    },
  };
}
