import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsvRows } from './csvParser';
import { generateTestNodes } from './testData';
import { getNextNameForType } from './nodeNaming';
import type { MiniGridNode } from '@/types/minigrid';

test('parseCsvRows reads lat/lng aliases, skips bad rows, numbers duplicates', () => {
  const nodes = parseCsvRows([
    { name: 'Source', type: 'SOURCE', latitude: '1.5', longitude: '2.5' },
    { name: 'House', type: 'terminal', lat: '3', lng: '4' },
    { name: 'House', type: 'terminal', lat: '5', lng: '6' },
    { name: 'Bad', type: 'terminal', lat: 'x', lng: '1' },
    { name: '', latitude: '7', longitude: '8' },
  ]);

  assert.deepEqual(
    nodes.map((n) => [n.name, n.type, n.lat, n.lng]),
    [
      ['Source', 'source', 1.5, 2.5],
      ['House', 'terminal', 3, 4],
      ['House 2', 'terminal', 5, 6],
      ['Unnamed', 'terminal', 7, 8],
    ]
  );
});

test('parseCsvRows honors an explicit index column', () => {
  const [a, b] = parseCsvRows([
    { name: 'A', lat: '1', lng: '1', index: '7' },
    { name: 'B', lat: '2', lng: '2' },
  ]);
  assert.equal(a.index, 7);
  assert.equal(b.index, 0);
});

test('generateTestNodes yields one source then terminals', () => {
  const nodes = generateTestNodes(5);
  assert.equal(nodes.length, 5);
  assert.equal(nodes[0].type, 'source');
  assert.equal(nodes[0].name, 'Source 01');
  assert.ok(nodes.slice(1).every((n) => n.type === 'terminal'));
  assert.equal(nodes[4].name, 'Terminal 04');
});

test('generateTestNodes throws when unique spots cannot be found', () => {
  assert.throws(() => generateTestNodes(5, () => 0.5), /Could not generate/);
});

test('getNextNameForType continues from the highest suffix', () => {
  const nodes: MiniGridNode[] = [
    { index: 0, name: 'Terminal 02', lat: 0, lng: 0, type: 'terminal' },
    { index: 1, name: 'Terminal 09', lat: 0, lng: 0, type: 'terminal' },
    { index: 2, name: 'Pole 30', lat: 0, lng: 0, type: 'pole' },
  ];
  assert.equal(getNextNameForType(nodes, 'terminal'), 'Terminal 10');
  assert.equal(getNextNameForType(nodes, 'source'), 'Source 01');
});
