import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';

export type IssueCategory = 'source' | 'disconnected' | 'loop' | 'inefficient';
type IssueSeverity = 'error' | 'warning';

export interface NetworkIssue {
  id: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  detail: string;
  nodeIndices: number[];
}

export interface ValidationLimits {
  poleToPoleMax: number;
  poleToTerminalMax: number;
  poleToTerminalMin: number;
}

// A terminal is flagged when its route from the source is this many times
// longer than the straight line AND wastes at least DETOUR_MIN_EXTRA_M.
const DETOUR_RATIO = 2;
const DETOUR_MIN_EXTRA_M = 50;

const isNetworkNode = (n: MiniGridNode) =>
  n.type === 'source' || n.type === 'terminal' || n.type === 'pole';

function straightLine(a: MiniGridNode, b: MiniGridNode) {
  const R = 6371e3;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function validateNetwork(
  nodes: MiniGridNode[],
  edges: MiniGridEdge[],
  limits: ValidationLimits
): NetworkIssue[] {
  const issues: NetworkIssue[] = [];
  const netNodes = nodes.filter(isNetworkNode);
  if (netNodes.length === 0) return issues;

  const byIndex = new Map(netNodes.map((n) => [n.index, n]));
  const label = (i: number) => byIndex.get(i)?.name ?? `#${i}`;

  const adj = new Map<number, { to: number; len: number }[]>();
  netNodes.forEach((n) => adj.set(n.index, []));
  const validEdges = edges.filter(
    (e) => byIndex.has(e.start.index) && byIndex.has(e.end.index)
  );
  validEdges.forEach((e) => {
    adj.get(e.start.index)!.push({ to: e.end.index, len: e.lengthMeters });
    adj.get(e.end.index)!.push({ to: e.start.index, len: e.lengthMeters });
  });

  const sources = netNodes.filter((n) => n.type === 'source');
  const terminals = netNodes.filter((n) => n.type === 'terminal');

  // ---- Source ----
  if (sources.length > 1) {
    issues.push({
      id: 'multiple-sources',
      category: 'source',
      severity: 'error',
      title: `${sources.length} source nodes found`,
      detail: `Only one power source is supported (${sources.map((s) => s.name).join(', ')}). Delete the extras.`,
      nodeIndices: sources.map((s) => s.index),
    });
  }

  // ---- Disconnected ----
  if (sources.length === 0 && terminals.length > 0) {
    issues.push({
      id: 'no-source',
      category: 'disconnected',
      severity: 'error',
      title: 'No source node',
      detail: 'Add a source so terminals have something to connect to.',
      nodeIndices: [],
    });
  } else {
    const reached = new Set<number>();
    const stack = sources.map((s) => s.index);
    stack.forEach((i) => reached.add(i));
    while (stack.length) {
      const cur = stack.pop()!;
      adj.get(cur)!.forEach(({ to }) => {
        if (!reached.has(to)) {
          reached.add(to);
          stack.push(to);
        }
      });
    }
    terminals
      .filter((t) => !reached.has(t.index))
      .forEach((t) =>
        issues.push({
          id: `disc-t-${t.index}`,
          category: 'disconnected',
          severity: 'error',
          title: `${t.name} is not connected`,
          detail:
            adj.get(t.index)!.length === 0
              ? 'No edges touch this terminal.'
              : 'Its edges do not lead back to the source.',
          nodeIndices: [t.index],
        })
      );
    netNodes
      .filter((n) => n.type === 'pole' && !reached.has(n.index))
      .forEach((p) =>
        issues.push({
          id: `disc-p-${p.index}`,
          category: 'disconnected',
          severity: 'warning',
          title: `${p.name} is isolated from the source`,
          detail: 'This pole adds cost but carries no power.',
          nodeIndices: [p.index],
        })
      );
  }

  // ---- Loops (edges that close a cycle) ----
  const parent = new Map<number, number>();
  netNodes.forEach((n) => parent.set(n.index, n.index));
  const find = (x: number): number => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)!)!);
      x = parent.get(x)!;
    }
    return x;
  };
  validEdges.forEach((e, i) => {
    const a = find(e.start.index);
    const b = find(e.end.index);
    if (a === b) {
      issues.push({
        id: `loop-${i}`,
        category: 'loop',
        severity: 'warning',
        title: `Loop: ${label(e.start.index)} – ${label(e.end.index)}`,
        detail: `This ${e.lengthMeters.toFixed(1)} m edge closes a cycle. Removing it would save wire if the network stays connected.`,
        nodeIndices: [e.start.index, e.end.index],
      });
    } else {
      parent.set(a, b);
    }
  });

  // ---- Inefficient connections ----
  validEdges.forEach((e, i) => {
    const a = byIndex.get(e.start.index)!;
    const b = byIndex.get(e.end.index)!;
    const bothPoles = [a, b].every((n) => n.type !== 'terminal');
    const max = bothPoles ? limits.poleToPoleMax : limits.poleToTerminalMax;
    if (e.lengthMeters > max + 0.1) {
      issues.push({
        id: `long-${i}`,
        category: 'inefficient',
        severity: 'warning',
        title: `Edge too long: ${a.name} – ${b.name}`,
        detail: `${e.lengthMeters.toFixed(1)} m exceeds the ${max} m limit.`,
        nodeIndices: [a.index, b.index],
      });
    }
    const isPoleToTerminal =
      (a.type === 'terminal') !== (b.type === 'terminal') &&
      (a.type === 'pole' || b.type === 'pole');
    if (
      isPoleToTerminal &&
      limits.poleToTerminalMin > 0 &&
      e.lengthMeters < limits.poleToTerminalMin - 0.1
    ) {
      issues.push({
        id: `short-${i}`,
        category: 'inefficient',
        severity: 'warning',
        title: `Edge too short: ${a.name} – ${b.name}`,
        detail: `${e.lengthMeters.toFixed(1)} m is below the ${limits.poleToTerminalMin} m minimum.`,
        nodeIndices: [a.index, b.index],
      });
    }
  });

  netNodes.forEach((n) => {
    const degree = adj.get(n.index)!.length;
    if (n.type === 'pole' && degree === 1) {
      issues.push({
        id: `deadend-${n.index}`,
        category: 'inefficient',
        severity: 'warning',
        title: `${n.name} is a dead-end pole`,
        detail: 'It has only one connection, so it serves nothing downstream.',
        nodeIndices: [n.index],
      });
    }
    if (n.type === 'terminal' && degree > 1) {
      issues.push({
        id: `relay-${n.index}`,
        category: 'inefficient',
        severity: 'warning',
        title: `${n.name} is used as a relay`,
        detail: `Terminals normally connect to one pole; this one has ${degree} connections.`,
        nodeIndices: [n.index],
      });
    }
  });

  // Detours: shortest wire route from the nearest source vs straight line
  if (sources.length > 0) {
    const dist = new Map<number, number>();
    netNodes.forEach((n) => dist.set(n.index, Infinity));
    sources.forEach((s) => dist.set(s.index, 0));
    const queue = sources.map((s) => s.index);
    const done = new Set<number>();
    while (queue.length) {
      queue.sort((x, y) => dist.get(x)! - dist.get(y)!);
      const cur = queue.shift()!;
      if (done.has(cur)) continue;
      done.add(cur);
      adj.get(cur)!.forEach(({ to, len }) => {
        const d = dist.get(cur)! + len;
        if (d < dist.get(to)!) {
          dist.set(to, d);
          queue.push(to);
        }
      });
    }
    terminals.forEach((t) => {
      const route = dist.get(t.index)!;
      if (!Number.isFinite(route)) return;
      const direct = Math.min(...sources.map((s) => straightLine(s, t)));
      if (
        direct > 0 &&
        route > direct * DETOUR_RATIO &&
        route - direct >= DETOUR_MIN_EXTRA_M
      ) {
        issues.push({
          id: `detour-${t.index}`,
          category: 'inefficient',
          severity: 'warning',
          title: `${t.name} has a long detour`,
          detail: `Wire route is ${route.toFixed(0)} m vs ${direct.toFixed(0)} m in a straight line (${(route / direct).toFixed(1)}×).`,
          nodeIndices: [t.index],
        });
      }
    });
  }

  return issues;
}
