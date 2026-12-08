import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateNetwork } from './validateNetwork';
import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';

const node = (
  index: number,
  type: MiniGridNode['type'],
  lat: number,
  lng: number
): MiniGridNode => ({ index, name: `${type}${index}`, lat, lng, type });
const edge = (a: MiniGridNode, b: MiniGridNode, len: number): MiniGridEdge => ({
  start: a,
  end: b,
  lengthMeters: len,
  voltage: 'low',
});
const limits = {
  poleToPoleMax: 30,
  poleToTerminalMax: 20,
  poleToTerminalMin: 0,
};
const cats = (i: ReturnType<typeof validateNetwork>) => i.map((x) => x.id);

test('clean network has no issues', () => {
  const s = node(0, 'source', 0, 0);
  const p = node(1, 'pole', 0, 0.0001);
  const t = node(2, 'terminal', 0, 0.0002);
  const issues = validateNetwork(
    [s, p, t],
    [edge(s, p, 11), edge(p, t, 11)],
    limits
  );
  assert.deepEqual(cats(issues), []);
});

test('flags disconnected terminal, loop and long edge', () => {
  const s = node(0, 'source', 0, 0);
  const p1 = node(1, 'pole', 0, 0.0001);
  const p2 = node(2, 'pole', 0.0001, 0.0001);
  const t = node(3, 'terminal', 0, 0.001);
  const issues = validateNetwork(
    [s, p1, p2, t],
    [edge(s, p1, 11), edge(p1, p2, 11), edge(p2, s, 40)],
    limits
  );
  const ids = cats(issues);
  assert.ok(ids.includes('disc-t-3'));
  assert.ok(ids.some((i) => i.startsWith('loop-')));
  assert.ok(ids.some((i) => i.startsWith('long-')));
  assert.ok(ids.includes('deadend-2') === false);
});

test('flags missing source', () => {
  const t = node(0, 'terminal', 0, 0);
  assert.deepEqual(cats(validateNetwork([t], [], limits)), ['no-source']);
});
