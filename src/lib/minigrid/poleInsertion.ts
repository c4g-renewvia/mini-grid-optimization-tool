import type {
  LengthConstraints,
  LengthConstraintsBase,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';
import { haversineDistance, interpolatePoint } from './geo';

const MAX_INTERMEDIATE_POLES = 500;

type NodeType = MiniGridNode['type'];

interface ChainPoint {
  lat: number;
  lng: number;
  type: NodeType;
}

export interface PoleInsertionInput {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  movedNodeName: string;
  limits: LengthConstraints;
}

export interface PoleInsertionResult {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  insertedPoles: MiniGridNode[];
}

/** Max wire length for a segment; 0 means the constraint is disabled. */
export function maxLengthFor(
  a: NodeType,
  b: NodeType,
  limits: LengthConstraintsBase
) {
  // The backend treats the source like a pole: only terminal edges use the terminal limit.
  return a === 'terminal' || b === 'terminal'
    ? limits.poleToTerminalMaxLength
    : limits.poleToPoleMaxLength;
}

export function createPoleFactory(nodes: MiniGridNode[]) {
  let nextIndex = nodes.reduce((max, n) => Math.max(max, n.index), 0) + 1;
  let nextNumber =
    nodes.reduce((max, n) => {
      const match = /^Pole (\d+)$/.exec(n.name);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0) + 1;

  return (lat: number, lng: number): MiniGridNode => ({
    index: nextIndex++,
    name: `Pole ${String(nextNumber++).padStart(3, '0')}`,
    type: 'pole',
    lat,
    lng,
    autoInserted: true,
  });
}

/**
 * Evenly spaced pole positions (excluding endpoints) so every resulting
 * segment respects its limit. Returns [] when the edge already fits and null
 * when it cannot be fixed (limits disabled or unreachable).
 */
export function planIntermediatePoles(
  start: MiniGridNode,
  end: MiniGridNode,
  limits: LengthConstraintsBase
): { lat: number; lng: number }[] | null {
  const directLimit = maxLengthFor(start.type, end.type, limits);
  if (!(directLimit > 0)) return null;
  if (
    haversineDistance(start.lat, start.lng, end.lat, end.lng) <= directLimit
  ) {
    return [];
  }
  if (!(limits.poleToPoleMaxLength > 0)) return null;

  const fits = (chain: ChainPoint[]) =>
    chain.every((a, i) => {
      const b = chain[i + 1];
      return (
        !b ||
        haversineDistance(a.lat, a.lng, b.lat, b.lng) <=
          maxLengthFor(a.type, b.type, limits)
      );
    });

  for (let count = 1; count <= MAX_INTERMEDIATE_POLES; count++) {
    const points = Array.from({ length: count }, (_, i) =>
      interpolatePoint(start, end, (i + 1) / (count + 1))
    );
    const chain: ChainPoint[] = [
      start,
      ...points.map((p) => ({ ...p, type: 'pole' as const })),
      end,
    ];
    if (fits(chain)) return points;
  }
  return null;
}

/**
 * After `movedNodeName` has been moved, replaces each of its over-long edges
 * with a chain of edges joined by newly inserted poles.
 */
export function insertPolesForOverlongEdges({
  nodes,
  edges,
  movedNodeName,
  limits,
}: PoleInsertionInput): PoleInsertionResult {
  const createPole = createPoleFactory(nodes);
  const insertedPoles: MiniGridNode[] = [];
  const nextEdges: MiniGridEdge[] = [];

  edges.forEach((edge) => {
    const touchesMoved =
      edge.start.name === movedNodeName || edge.end.name === movedNodeName;
    const plan = touchesMoved
      ? planIntermediatePoles(edge.start, edge.end, limits[edge.voltage])
      : [];

    if (!plan || plan.length === 0) {
      nextEdges.push(edge);
      return;
    }

    const poles = plan.map((p) => createPole(p.lat, p.lng));
    insertedPoles.push(...poles);

    const chain = [edge.start, ...poles, edge.end];
    for (let i = 0; i < chain.length - 1; i++) {
      const [a, b] = [chain[i], chain[i + 1]];
      nextEdges.push({
        start: a,
        end: b,
        voltage: edge.voltage,
        lengthMeters: haversineDistance(a.lat, a.lng, b.lat, b.lng),
      });
    }
  });

  return {
    nodes: insertedPoles.length ? [...nodes, ...insertedPoles] : nodes,
    edges: nextEdges,
    insertedPoles,
  };
}
