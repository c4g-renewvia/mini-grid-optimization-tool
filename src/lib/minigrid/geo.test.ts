import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { haversineDistance, interpolatePoint } from './geo';

describe('haversineDistance', () => {
  it('is zero for identical points', () => {
    assert.equal(haversineDistance(10, 20, 10, 20), 0);
  });

  it('measures one degree of latitude as about 111.2 km', () => {
    const d = haversineDistance(0, 0, 1, 0);
    assert.ok(Math.abs(d - 111195) < 100, `got ${d}`);
  });

  it('is symmetric', () => {
    const a = haversineDistance(5, 5, 6, 7);
    const b = haversineDistance(6, 7, 5, 5);
    assert.ok(Math.abs(a - b) < 1e-6);
  });
});

describe('interpolatePoint', () => {
  const from = { lat: 0, lng: 0 };
  const to = { lat: 10, lng: -20 };

  it('returns the endpoints at fractions 0 and 1', () => {
    assert.deepEqual(interpolatePoint(from, to, 0), from);
    assert.deepEqual(interpolatePoint(from, to, 1), to);
  });

  it('returns the midpoint at 0.5', () => {
    assert.deepEqual(interpolatePoint(from, to, 0.5), { lat: 5, lng: -10 });
  });
});
