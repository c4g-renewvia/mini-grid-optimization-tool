import assert from 'node:assert/strict';
import { test } from 'node:test';
import { removeEdge, removePoint, type GraphLayout } from './graphEdits';
import { computeCostBreakdown } from './costBreakdown';
import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';

const costs = { poleCost: 100, lowVoltageCost: 2, highVoltageCost: 5 };

const node = (name: string, type: MiniGridNode['type'], i: number) => ({
  index: i,
  name,
  type,
  lat: 0,
  lng: i,
});

const source = node('S', 'source', 0);
const pole = node('P', 'pole', 1);
const terminal = node('T', 'terminal', 2);

const edge = (
  start: MiniGridNode,
  end: MiniGridNode,
  lengthMeters: number,
  voltage: MiniGridEdge['voltage'] = 'low'
): MiniGridEdge => ({ start, end, lengthMeters, voltage });

const layout = (): GraphLayout => {
  const nodes = [source, pole, terminal];
  const edges = [edge(source, pole, 10), edge(pole, terminal, 20, 'high')];
  return {
    nodes,
    edges,
    costBreakdown: computeCostBreakdown(nodes, edges, costs, 1),
  };
};

test('removePoint drops the node, its edges, and reprices', () => {
  const result = removePoint(layout(), 'P', costs);

  assert.deepEqual(
    result.nodes.map((n) => n.name),
    ['S', 'T']
  );
  assert.equal(result.edges.length, 0);
  assert.equal(result.costBreakdown.poleCount, 0);
  assert.equal(result.costBreakdown.grandTotal, 0);
  assert.equal(result.costBreakdown.solverTerminalCount, 1);
});

test('removePoint on a terminal keeps unrelated edges and poles', () => {
  const result = removePoint(layout(), 'T', costs);

  assert.equal(result.edges.length, 1);
  assert.equal(result.costBreakdown.poleCount, 1);
  assert.equal(result.costBreakdown.lowVoltageMeters, 10);
  assert.equal(result.costBreakdown.grandTotal, 100 + 10 * 2);
});

test('removeEdge matches either direction and subtracts only that wire', () => {
  const start = layout();
  const reversed = edge(terminal, pole, 20, 'high');
  const result = removeEdge(start, reversed, costs);

  assert.equal(result.edges.length, 1);
  assert.equal(result.costBreakdown.highVoltageMeters, 0);
  assert.equal(result.costBreakdown.highWireCost, 0);
  assert.equal(result.costBreakdown.lowVoltageMeters, 10);
  assert.equal(result.costBreakdown.grandTotal, 100 + 10 * 2);
  assert.equal(result.nodes, start.nodes);
});
