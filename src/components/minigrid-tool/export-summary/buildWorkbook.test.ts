import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildWorkbook } from './buildWorkbook';
import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';

const node = (
  index: number,
  type: MiniGridNode['type'],
  lng: number
): MiniGridNode => ({ index, name: `${type}${index}`, lat: 0, lng, type });

test('builds all sheets with consistent totals', async () => {
  const s = node(0, 'source', 0);
  const p = node(1, 'pole', 0.0001);
  const t = node(2, 'terminal', 0.0002);
  const edges: MiniGridEdge[] = [
    { start: s, end: p, lengthMeters: 11.1, voltage: 'low' },
    { start: p, end: t, lengthMeters: 11.1, voltage: 'low' },
  ];
  const wb = await buildWorkbook({
    nodes: [s, p, t],
    edges,
    solverName: 'Test',
    limits: { poleToPoleMax: 30, poleToTerminalMax: 20, poleToTerminalMin: 0 },
    poleCost: 1000,
    lowVoltageCost: 20,
    highVoltageCost: 0,
    baseline: null,
    generatedAt: new Date('2026-01-01'),
  });
  assert.deepEqual(
    wb.worksheets.map((w) => w.name),
    [
      'Summary',
      'Bill of Quantities',
      'Pole Schedule',
      'Conductor Schedule',
      'Customer Connections',
      'Network Check',
    ]
  );
  const buf = await wb.xlsx.writeBuffer();
  assert.ok(buf.byteLength > 1000);
  const boq = wb.getWorksheet('Bill of Quantities')!;
  assert.equal(
    (boq.getCell('E5').value as { result: number }).result,
    1000 + 22.2 * 20
  );
  assert.equal(
    wb.getWorksheet('Customer Connections')!.getRow(2).getCell(7).value,
    'Connected'
  );
});
