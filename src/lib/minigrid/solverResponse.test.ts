import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SolverResponse } from '@/lib/api/solver';
import {
  costBreakdownFromSolverResponse,
  normalizeSolverEdges,
  toLengthConstraints,
} from './solverResponse';

describe('normalizeSolverEdges', () => {
  it('defaults missing length and voltage', () => {
    const a = { index: 0, name: 'a', lat: 0, lng: 0, type: 'source' as const };
    const [e] = normalizeSolverEdges([{ start: a, end: a } as never]);
    assert.equal(e.lengthMeters, 0);
    assert.equal(e.voltage, 'low');
  });

  it('handles undefined input', () => {
    assert.deepEqual(normalizeSolverEdges(undefined), []);
  });
});

describe('costBreakdownFromSolverResponse', () => {
  it('maps backend totals and zero-fills absent fields', () => {
    const full = costBreakdownFromSolverResponse(
      {
        totalLowVoltageMeters: 10,
        totalHighVoltageMeters: 5,
        totalCostEstimate: 99,
        numPolesUsed: 3,
      } as SolverResponse,
      7,
      4
    );
    assert.equal(full.totalMeters, 15);
    assert.equal(full.grandTotal, 99);
    assert.equal(full.poleCount, 3);
    assert.equal(full.pointCount, 7);
    assert.equal(full.solverTerminalCount, 4);
    assert.equal(full.wireCost, 0);
  });
});

describe('toLengthConstraints', () => {
  it('groups the flat limits by voltage', () => {
    const c = toLengthConstraints({
      lowVoltagePoleToPoleMaxLength: 1,
      lowVoltagePoleToTerminalMaxLength: 2,
      lowVoltagePoleToTerminalMinLength: 3,
      highVoltagePoleToPoleLengthConstraint: 4,
      highVoltagePoleToTerminalMaxLength: 5,
      highVoltagePoleToTerminalMinLength: 6,
    });
    assert.deepEqual(c.low, {
      poleToPoleMaxLength: 1,
      poleToTerminalMaxLength: 2,
      poleToTerminalMinLength: 3,
    });
    assert.deepEqual(c.high, {
      poleToPoleMaxLength: 4,
      poleToTerminalMaxLength: 5,
      poleToTerminalMinLength: 6,
    });
  });
});
