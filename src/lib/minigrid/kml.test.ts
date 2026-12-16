import '@/test/setupDom';

import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';
import { computeCostBreakdown } from './costBreakdown';
import { buildKml } from './kmlExport';
import { parseKml } from './kmlParser';

const nodes: MiniGridNode[] = [
  { index: 0, name: 'Power Source', type: 'source', lat: 1.5, lng: 2.5 },
  { index: 1, name: 'Pole 01', type: 'pole', lat: 1.51, lng: 2.51 },
  {
    index: 2,
    name: 'Terminal <1> & co',
    type: 'terminal',
    lat: 1.52,
    lng: 2.52,
  },
];
const edges: MiniGridEdge[] = [
  { start: nodes[0], end: nodes[1], lengthMeters: 120, voltage: 'high' },
  { start: nodes[1], end: nodes[2], lengthMeters: 30, voltage: 'low' },
];
const units = { poleCost: 100, lowVoltageCost: 2, highVoltageCost: 5 };
const input = {
  nodes,
  edges,
  costBreakdown: computeCostBreakdown(nodes, edges, units),
  ...units,
};

describe('buildKml', () => {
  it('escapes XML special characters in names', () => {
    const kml = buildKml(input);
    assert.ok(kml.includes('Terminal &lt;1&gt; &amp; co'));
    assert.ok(!kml.includes('Terminal <1>'));
  });

  it('is well-formed XML', () => {
    const doc = new DOMParser().parseFromString(
      buildKml(input),
      'application/xml'
    );
    assert.equal(doc.getElementsByTagName('parsererror').length, 0);
  });

  it('labels an unsolved layout differently', () => {
    assert.ok(!buildKml({ ...input, edges: [] }).includes('Solved'));
    assert.ok(buildKml(input).includes('Solved'));
  });
});

describe('parseKml', () => {
  it('round-trips nodes and edges from buildKml', () => {
    const parsed = parseKml(buildKml(input));
    // Poles are exported under an index-based display name ("Pole 001")
    assert.deepEqual(parsed.nodes.map((n) => [n.name, n.type]).sort(), [
      ['Pole 001', 'pole'],
      ['Power Source', 'source'],
      ['Terminal <1> & co', 'terminal'],
    ]);
    const source = parsed.nodes.find((n) => n.type === 'source')!;
    assert.ok(Math.abs(source.lat - 1.5) < 1e-6);
    assert.ok(Math.abs(source.lng - 2.5) < 1e-6);
    assert.equal(parsed.edges.length, 2);
    assert.deepEqual(parsed.edges.map((e) => e.voltage).sort(), [
      'high',
      'low',
    ]);
  });

  it('returns an empty result for malformed XML', () => {
    const errors = mock.method(console, 'error', () => {});
    try {
      const parsed = parseKml('<kml><Document></kml>');
      assert.deepEqual(parsed.nodes, []);
      assert.deepEqual(parsed.edges, []);
    } finally {
      errors.mock.restore();
    }
  });

  it('tolerates gx extension tags', () => {
    const kml = buildKml(input).replace(
      '<Document>',
      '<Document><gx:drawOrder>1</gx:drawOrder>'
    );
    assert.equal(parseKml(kml).nodes.length, 3);
  });
});
