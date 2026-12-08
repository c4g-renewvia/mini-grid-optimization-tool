import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  insertPolesForOverlongEdges,
  planIntermediatePoles,
} from './poleInsertion';
import { haversineDistance } from './geo';
import { adjustPolesAfterMove } from './poleAdjustment';
import type {
  LengthConstraints,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';

const limits: LengthConstraints = {
  low: {
    poleToPoleMaxLength: 30,
    poleToTerminalMaxLength: 20,
    poleToTerminalMinLength: 0,
  },
  high: {
    poleToPoleMaxLength: 0,
    poleToTerminalMaxLength: 0,
    poleToTerminalMinLength: 0,
  },
};

// ~0.000009 degrees of longitude at the equator is ~1 m
const node = (
  index: number,
  type: MiniGridNode['type'],
  meters: number
): MiniGridNode => ({
  index,
  name:
    type === 'pole'
      ? `Pole ${String(index).padStart(3, '0')}`
      : `${type}${index}`,
  type,
  lat: 0,
  lng: meters / 111195,
});
const edge = (
  a: MiniGridNode,
  b: MiniGridNode,
  voltage: 'low' | 'high' = 'low'
): MiniGridEdge => ({
  start: a,
  end: b,
  voltage,
  lengthMeters: haversineDistance(a.lat, a.lng, b.lat, b.lng),
});

test('edges within limits are untouched', () => {
  const a = node(1, 'pole', 0);
  const b = node(2, 'pole', 25);
  assert.deepEqual(planIntermediatePoles(a, b, limits.low), []);
  const result = insertPolesForOverlongEdges({
    nodes: [a, b],
    edges: [edge(a, b)],
    movedNodeName: b.name,
    limits,
  });
  assert.equal(result.insertedPoles.length, 0);
});

test('long pole-to-pole edge is split into valid segments', () => {
  const a = node(1, 'pole', 0);
  const b = node(2, 'pole', 100);
  const result = insertPolesForOverlongEdges({
    nodes: [a, b],
    edges: [edge(a, b)],
    movedNodeName: b.name,
    limits,
  });
  assert.equal(result.insertedPoles.length, 3);
  assert.equal(result.nodes.length, 5);
  assert.equal(result.edges.length, 4);
  result.edges.forEach((e) => assert.ok(e.lengthMeters <= 30));
  assert.deepEqual(
    result.insertedPoles.map((p) => p.name),
    ['Pole 003', 'Pole 004', 'Pole 005']
  );
});

test('terminal end respects the pole-to-terminal limit', () => {
  const p = node(1, 'pole', 0);
  const t = node(2, 'terminal', 50);
  const result = insertPolesForOverlongEdges({
    nodes: [p, t],
    edges: [edge(p, t)],
    movedNodeName: t.name,
    limits,
  });
  const last = result.edges[result.edges.length - 1];
  assert.equal(last.end.name, t.name);
  assert.ok(last.lengthMeters <= 20);
  result.edges.forEach((e) => assert.ok(e.lengthMeters <= 30));
});

test('only edges attached to the moved node are modified', () => {
  const a = node(1, 'pole', 0);
  const b = node(2, 'pole', 100);
  const c = node(3, 'pole', 300);
  const result = insertPolesForOverlongEdges({
    nodes: [a, b, c],
    edges: [edge(a, b), edge(b, c)],
    movedNodeName: a.name,
    limits,
  });
  assert.equal(result.edges.length, 4 + 1);
});

test('disabled constraint (0) never inserts poles', () => {
  const a = node(1, 'pole', 0);
  const b = node(2, 'pole', 500);
  const result = insertPolesForOverlongEdges({
    nodes: [a, b],
    edges: [edge(a, b, 'high')],
    movedNodeName: b.name,
    limits,
  });
  assert.equal(result.insertedPoles.length, 0);
  assert.equal(result.edges.length, 1);
});

test('dragging back collapses auto-inserted poles', () => {
  const a = node(1, 'pole', 0);
  const b = node(2, 'pole', 100);
  const far = insertPolesForOverlongEdges({
    nodes: [a, b],
    edges: [edge(a, b)],
    movedNodeName: b.name,
    limits,
  });
  assert.equal(far.insertedPoles.length, 3);

  const closer = { ...b, lng: 40 / 111195 };
  const nodes = far.nodes.map((n) => (n.name === b.name ? closer : n));
  const edges = far.edges.map((e) =>
    e.end.name === b.name ? { ...e, end: closer } : e
  );
  const result = adjustPolesAfterMove({
    nodes,
    edges,
    movedNodeName: b.name,
    limits,
  });
  assert.equal(result.changed, true);
  assert.equal(result.nodes.filter((n) => n.autoInserted).length, 1);
  assert.equal(result.edges.length, 2);
  result.edges.forEach((e) => assert.ok(e.lengthMeters <= 30));
});

test('manually placed poles are never removed', () => {
  const a = node(1, 'pole', 0);
  const mid = node(2, 'pole', 10);
  const b = node(3, 'pole', 20);
  const result = adjustPolesAfterMove({
    nodes: [a, mid, b],
    edges: [edge(a, mid), edge(mid, b)],
    movedNodeName: b.name,
    limits,
  });
  assert.equal(result.changed, false);
  assert.equal(result.nodes.length, 3);
});
