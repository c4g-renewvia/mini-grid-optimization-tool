import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';
import {
  computeCostBreakdown,
  createEmptyCostBreakdown,
} from './costBreakdown';

const node = (
  index: number,
  type: MiniGridNode['type'],
  name = `${type}${index}`
): MiniGridNode => ({ index, name, type, lat: 0, lng: 0 });

const edge = (
  start: MiniGridNode,
  end: MiniGridNode,
  lengthMeters: number,
  voltage: MiniGridEdge['voltage']
): MiniGridEdge => ({ start, end, lengthMeters, voltage });

describe('createEmptyCostBreakdown', () => {
  it('starts everything at zero', () => {
    const empty = createEmptyCostBreakdown();
    assert.ok(Object.values(empty).every((v) => v === 0));
  });

  it('returns a fresh object each time', () => {
    assert.notEqual(createEmptyCostBreakdown(), createEmptyCostBreakdown());
  });
});

describe('computeCostBreakdown', () => {
  const s = node(0, 'source');
  const p = node(1, 'pole');
  const t = node(2, 'terminal');
  const units = { poleCost: 100, lowVoltageCost: 2, highVoltageCost: 5 };

  it('splits meters and costs by voltage and counts poles', () => {
    const result = computeCostBreakdown(
      [s, p, t],
      [edge(s, p, 100, 'high'), edge(p, t, 40, 'low')],
      units,
      1
    );
    assert.equal(result.highVoltageMeters, 100);
    assert.equal(result.lowVoltageMeters, 40);
    assert.equal(result.totalMeters, 140);
    assert.equal(result.highWireCost, 500);
    assert.equal(result.lowWireCost, 80);
    assert.equal(result.wireCost, 580);
    assert.equal(result.poleCount, 1);
    assert.equal(result.poleCost, 100);
    assert.equal(result.pointCount, 3);
    assert.equal(result.grandTotal, 680);
    assert.equal(result.solverTerminalCount, 1);
  });

  it('treats a missing edge length as zero', () => {
    const bad = { ...edge(s, t, 0, 'low'), lengthMeters: undefined as never };
    assert.equal(computeCostBreakdown([s, t], [bad], units).grandTotal, 0);
  });

  it('is zero for an empty graph', () => {
    assert.equal(computeCostBreakdown([], [], units).grandTotal, 0);
  });
});
