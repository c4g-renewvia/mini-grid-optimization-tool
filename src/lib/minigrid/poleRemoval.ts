import type {
  LengthConstraints,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';
import { haversineDistance } from './geo';
import { planIntermediatePoles } from './poleInsertion';

export interface PoleRemovalInput {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  movedNodeName: string;
  limits: LengthConstraints;
}

export interface PoleRemovalResult {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  removedPoleNames: string[];
}

interface Chain {
  anchor: MiniGridNode;
  poles: MiniGridNode[];
  edges: MiniGridEdge[];
  voltage: MiniGridEdge['voltage'];
}

const otherEnd = (edge: MiniGridEdge, name: string) =>
  edge.start.name === name ? edge.end : edge.start;

// Walks from the moved node through auto-inserted, degree-2 poles of one voltage.
function findChain(
  first: MiniGridEdge,
  movedNodeName: string,
  incident: Map<string, MiniGridEdge[]>,
  poleByName: Map<string, MiniGridNode>
): Chain | null {
  const chain: Chain = {
    anchor: otherEnd(first, movedNodeName),
    poles: [],
    edges: [first],
    voltage: first.voltage,
  };
  let prevEdge = first;

  for (;;) {
    const pole = poleByName.get(chain.anchor.name);
    const around = incident.get(chain.anchor.name) ?? [];
    const isRemovable =
      pole?.autoInserted === true &&
      around.length === 2 &&
      around.every((e) => e.voltage === chain.voltage);
    if (!isRemovable) return chain.poles.length ? chain : null;
    if (chain.poles.some((p) => p.name === pole.name)) return null;

    const next = around.find((e) => e !== prevEdge);
    if (!next) return null;
    chain.poles.push(pole);
    chain.edges.push(next);
    chain.anchor = otherEnd(next, chain.anchor.name);
    prevEdge = next;
    if (chain.anchor.name === movedNodeName) return null;
  }
}

/**
 * After `movedNodeName` has been moved, collapses chains of auto-inserted poles
 * leading to it whenever fewer poles would still satisfy the length limits.
 */
export function removeRedundantPoles({
  nodes,
  edges,
  movedNodeName,
  limits,
}: PoleRemovalInput): PoleRemovalResult {
  const incident = new Map<string, MiniGridEdge[]>();
  edges.forEach((e) =>
    [e.start.name, e.end.name].forEach((name) =>
      incident.set(name, [...(incident.get(name) ?? []), e])
    )
  );
  const poleByName = new Map(
    nodes.filter((n) => n.type === 'pole').map((n) => [n.name, n])
  );
  const moved = nodes.find((n) => n.name === movedNodeName);
  if (!moved) return { nodes, edges, removedPoleNames: [] };

  const droppedEdges = new Set<MiniGridEdge>();
  const addedEdges: MiniGridEdge[] = [];
  const removed = new Set<string>();

  (incident.get(movedNodeName) ?? []).forEach((first) => {
    if (droppedEdges.has(first)) return;
    const chain = findChain(first, movedNodeName, incident, poleByName);
    if (!chain) return;

    const plan = planIntermediatePoles(
      chain.anchor,
      moved,
      limits[chain.voltage]
    );
    if (!plan || plan.length >= chain.poles.length) return;

    // Keep the poles nearest the anchor and slide them to the new spacing
    const kept = chain.poles
      .slice()
      .reverse()
      .slice(0, plan.length)
      .map((p, i) => ({ ...p, lat: plan[i].lat, lng: plan[i].lng }));
    chain.poles
      .filter((p) => !kept.some((k) => k.name === p.name))
      .forEach((p) => removed.add(p.name));
    kept.forEach((k) => poleByName.set(k.name, k));

    chain.edges.forEach((e) => droppedEdges.add(e));
    const path = [chain.anchor, ...kept, moved];
    for (let i = 0; i < path.length - 1; i++) {
      const [a, b] = [path[i], path[i + 1]];
      addedEdges.push({
        start: a,
        end: b,
        voltage: chain.voltage,
        lengthMeters: haversineDistance(a.lat, a.lng, b.lat, b.lng),
      });
    }
  });

  if (droppedEdges.size === 0) return { nodes, edges, removedPoleNames: [] };

  return {
    nodes: nodes
      .filter((n) => !removed.has(n.name))
      .map((n) => (n.type === 'pole' ? (poleByName.get(n.name) ?? n) : n)),
    edges: [...edges.filter((e) => !droppedEdges.has(e)), ...addedEdges],
    removedPoleNames: [...removed],
  };
}
