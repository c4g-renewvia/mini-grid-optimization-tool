import type ExcelJS from 'exceljs';
import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';
import {
  validateNetwork,
  type ValidationLimits,
} from '../network-validation/validateNetwork';
import type { SolverSnapshot } from './ExportSummary';

export interface WorkbookInput {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  solverName: string;
  limits: ValidationLimits;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
  baseline: SolverSnapshot | null;
  generatedAt: Date;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const USD = '"$"#,##0.00';
const M = '#,##0.0';
const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FF047857' },
};

function styleHeader(row: ExcelJS.Row) {
  row.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = HEADER_FILL;
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  row.height = 22;
}

function addTable(
  ws: ExcelJS.Worksheet,
  columns: { header: string; width: number; fmt?: string }[]
) {
  ws.columns = columns.map((c) => ({
    header: c.header,
    width: c.width,
    style: c.fmt ? { numFmt: c.fmt } : {},
  }));
  styleHeader(ws.getRow(1));
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

function shortestRoutes(
  adj: Map<number, { to: number; len: number }[]>,
  sources: number[]
) {
  const dist = new Map<number, number>();
  sources.forEach((s) => dist.set(s, 0));
  const queue = [...sources];
  while (queue.length) {
    queue.sort((a, b) => dist.get(a)! - dist.get(b)!);
    const cur = queue.shift()!;
    (adj.get(cur) ?? []).forEach(({ to, len }) => {
      const d = dist.get(cur)! + len;
      if (d < (dist.get(to) ?? Infinity)) {
        dist.set(to, d);
        queue.push(to);
      }
    });
  }
  return dist;
}

export async function buildWorkbook(
  input: WorkbookInput
): Promise<ExcelJS.Workbook> {
  const ExcelJSLib = (await import('exceljs')).default;
  const wb = new ExcelJSLib.Workbook();
  wb.creator = 'Mini-Grid Optimization Tool';
  wb.created = input.generatedAt;

  const net = input.nodes.filter(
    (n) => n.type === 'source' || n.type === 'terminal' || n.type === 'pole'
  );
  const byIndex = new Map(net.map((n) => [n.index, n]));
  const edges = input.edges.filter(
    (e) => byIndex.has(e.start.index) && byIndex.has(e.end.index)
  );
  const poles = net.filter((n) => n.type === 'pole');
  const terminals = net.filter((n) => n.type === 'terminal');
  const sources = net.filter((n) => n.type === 'source');

  const adj = new Map<number, { to: number; len: number }[]>();
  net.forEach((n) => adj.set(n.index, []));
  edges.forEach((e) => {
    adj.get(e.start.index)!.push({ to: e.end.index, len: e.lengthMeters });
    adj.get(e.end.index)!.push({ to: e.start.index, len: e.lengthMeters });
  });
  const routes = shortestRoutes(
    adj,
    sources.map((s) => s.index)
  );

  const unitFor = (v: 'low' | 'high') =>
    v === 'low' ? input.lowVoltageCost : input.highVoltageCost;
  const lowM = round1(
    edges
      .filter((e) => e.voltage === 'low')
      .reduce((a, e) => a + e.lengthMeters, 0)
  );
  const highM = round1(
    edges
      .filter((e) => e.voltage === 'high')
      .reduce((a, e) => a + e.lengthMeters, 0)
  );
  const totalM = lowM + highM;
  const total =
    poles.length * input.poleCost +
    lowM * input.lowVoltageCost +
    highM * input.highVoltageCost;

  const sum = wb.addWorksheet('Summary', {
    properties: { tabColor: { argb: 'FF047857' } },
  });

  // ---------- Bill of Quantities (live formulas) ----------
  const boq = wb.addWorksheet('Bill of Quantities');
  addTable(boq, [
    { header: 'Item', width: 30 },
    { header: 'Unit', width: 10 },
    { header: 'Quantity', width: 14, fmt: '#,##0.0' },
    { header: 'Unit cost', width: 14, fmt: USD },
    { header: 'Total cost', width: 16, fmt: USD },
  ]);
  const boqRows: [string, string, number, number][] = [
    ['Poles', 'each', poles.length, input.poleCost],
    ['Low-voltage conductor', 'm', lowM, input.lowVoltageCost],
    ['High-voltage conductor', 'm', highM, input.highVoltageCost],
  ];
  boqRows.forEach(([item, unit, qty, uc], i) => {
    const r = i + 2;
    boq.addRow([
      item,
      unit,
      qty,
      uc,
      { formula: `C${r}*D${r}`, result: qty * uc },
    ]);
  });
  const boqTotal = boq.addRow([
    'TOTAL',
    '',
    '',
    '',
    { formula: 'SUM(E2:E4)', result: total },
  ]);
  boqTotal.font = { bold: true };
  boq.addRow([]);
  boq.addRow(['Edit the unit costs (column D) to recalculate.']).font = {
    italic: true,
    color: { argb: 'FF6B7280' },
  };

  // ---------- Summary ----------
  sum.columns = [{ width: 32 }, { width: 20 }, { width: 20 }, { width: 20 }];
  const title = sum.addRow(['Mini-Grid Design Summary']);
  title.font = { bold: true, size: 16 };
  sum.addRow(['Generated', input.generatedAt.toLocaleString()]);
  sum.addRow(['Solver', input.solverName || 'N/A']);
  sum.addRow([]);

  const section = (name: string) => {
    const r = sum.addRow([name]);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    r.eachCell({ includeEmpty: true }, (c) => (c.fill = HEADER_FILL));
    r.getCell(2).fill = HEADER_FILL;
    r.getCell(3).fill = HEADER_FILL;
    r.getCell(4).fill = HEADER_FILL;
  };

  section('Network');
  sum.addRow(['Source nodes', sources.length]);
  sum.addRow(['Terminals (customers)', terminals.length]);
  sum.addRow(['Poles', poles.length]);
  sum.addRow(['Spans', edges.length]);
  sum.addRow(['LV conductor (m)', lowM]).getCell(2).numFmt = M;
  sum.addRow(['HV conductor (m)', highM]).getCell(2).numFmt = M;
  sum.addRow(['Total conductor (m)', totalM]).getCell(2).numFmt = M;
  const spanLens = edges.map((e) => e.lengthMeters);
  sum
    .addRow([
      'Longest span (m)',
      spanLens.length ? round1(Math.max(...spanLens)) : 0,
    ])
    .getCell(2).numFmt = M;
  sum
    .addRow([
      'Average span (m)',
      spanLens.length ? round1(totalM / spanLens.length) : 0,
    ])
    .getCell(2).numFmt = M;
  const farthest = terminals
    .map((t) => routes.get(t.index))
    .filter((d): d is number => d !== undefined);
  sum
    .addRow([
      'Furthest customer from source (m, along wire)',
      farthest.length ? round1(Math.max(...farthest)) : 'N/A',
    ])
    .getCell(2).numFmt = M;
  sum.addRow([]);

  section('Design assumptions');
  sum.addRow(['Max LV pole-to-pole (m)', input.limits.poleToPoleMax]);
  sum.addRow(['Max LV pole-to-terminal (m)', input.limits.poleToTerminalMax]);
  sum.addRow(['Min LV pole-to-terminal (m)', input.limits.poleToTerminalMin]);
  sum.addRow(['Pole cost ($ each)', input.poleCost]).getCell(2).numFmt = USD;
  sum.addRow(['LV conductor ($/m)', input.lowVoltageCost]).getCell(2).numFmt =
    USD;
  sum.addRow(['HV conductor ($/m)', input.highVoltageCost]).getCell(2).numFmt =
    USD;
  sum.addRow([]);

  section('Baseline vs final design');
  const head = sum.addRow(['', 'Baseline (solver)', 'Final design', 'Change']);
  head.font = { bold: true };
  const b = input.baseline;
  const cmp = (
    label: string,
    base: number | null,
    live: number,
    fmt?: string
  ) => {
    const r = sum.addRow([
      label,
      base ?? 'N/A',
      live,
      base === null ? 'N/A' : round1((live - base) * 100) / 100,
    ]);
    if (fmt) [2, 3, 4].forEach((c) => (r.getCell(c).numFmt = fmt));
  };
  const bTotal = b?.total ?? null;
  cmp('Poles', b?.poleCount ?? null, poles.length);
  cmp('LV conductor (m)', b?.lowMeters ?? null, lowM, M);
  cmp('HV conductor (m)', b?.highMeters ?? null, highM, M);
  cmp('Terminals', b?.terminalCount ?? null, terminals.length);
  cmp(
    'Pole cost',
    b ? b.poleCount * b.poleUnit : null,
    poles.length * input.poleCost,
    USD
  );
  cmp(
    'LV conductor cost',
    b ? b.lowMeters * b.lowUnit : null,
    lowM * input.lowVoltageCost,
    USD
  );
  cmp(
    'HV conductor cost',
    b ? b.highMeters * b.highUnit : null,
    highM * input.highVoltageCost,
    USD
  );
  const totRow = sum.addRow([
    'TOTAL COST',
    bTotal ?? 'N/A',
    { formula: "'Bill of Quantities'!E5", result: total },
    bTotal === null ? 'N/A' : total - bTotal,
  ]);
  totRow.font = { bold: true };
  [2, 3, 4].forEach((c) => (totRow.getCell(c).numFmt = USD));
  const perConn = (t: number, n: number) => (n > 0 ? t / n : 'N/A');
  const efficiency = sum.addRow([
    'Cost per connection',
    b && bTotal !== null ? perConn(bTotal, b.terminalCount) : 'N/A',
    perConn(total, terminals.length),
  ]);
  const perKm = sum.addRow([
    'Cost per km',
    b && bTotal !== null && b.lowMeters + b.highMeters > 0
      ? bTotal / ((b.lowMeters + b.highMeters) / 1000)
      : 'N/A',
    totalM > 0 ? total / (totalM / 1000) : 'N/A',
  ]);
  [efficiency, perKm].forEach((r) =>
    [2, 3].forEach((c) => (r.getCell(c).numFmt = USD))
  );
  sum.addRow([]);
  sum.addRow([
    'Baseline costs use the unit prices in effect when the solver ran.',
  ]).font = { italic: true, color: { argb: 'FF6B7280' } };

  // ---------- Pole schedule ----------
  const ps = wb.addWorksheet('Pole Schedule');
  addTable(ps, [
    { header: 'Pole', width: 18 },
    { header: 'Latitude', width: 14, fmt: '0.000000' },
    { header: 'Longitude', width: 14, fmt: '0.000000' },
    { header: 'Connections', width: 13 },
    { header: 'Customers served directly', width: 16 },
    { header: 'Connected to', width: 48 },
    { header: 'Distance from source (m)', width: 16, fmt: M },
    { header: 'Notes', width: 28 },
  ]);
  poles.forEach((p) => {
    const nb = adj.get(p.index)!;
    const names = nb.map(
      (x) => `${byIndex.get(x.to)!.name} (${round1(x.len)} m)`
    );
    const served = nb.filter(
      (x) => byIndex.get(x.to)!.type === 'terminal'
    ).length;
    ps.addRow([
      p.name,
      p.lat,
      p.lng,
      nb.length,
      served,
      names.join(', '),
      routes.has(p.index) ? round1(routes.get(p.index)!) : 'Unreachable',
      nb.length === 1
        ? 'Dead-end pole'
        : !routes.has(p.index)
          ? 'Not connected to source'
          : '',
    ]);
  });
  if (poles.length === 0) ps.addRow(['No poles in this design']);

  // ---------- Conductor schedule ----------
  const cs = wb.addWorksheet('Conductor Schedule');
  addTable(cs, [
    { header: 'Span', width: 8 },
    { header: 'From', width: 18 },
    { header: 'From type', width: 12 },
    { header: 'To', width: 18 },
    { header: 'To type', width: 12 },
    { header: 'Voltage', width: 10 },
    { header: 'Length (m)', width: 12, fmt: M },
    { header: 'Unit cost ($/m)', width: 14, fmt: USD },
    { header: 'Cost', width: 14, fmt: USD },
  ]);
  edges.forEach((e, i) => {
    const r = i + 2;
    const len = round1(e.lengthMeters);
    cs.addRow([
      i + 1,
      e.start.name,
      e.start.type,
      e.end.name,
      e.end.type,
      e.voltage === 'low' ? 'LV' : 'HV',
      len,
      unitFor(e.voltage),
      { formula: `G${r}*H${r}`, result: len * unitFor(e.voltage) },
    ]);
  });
  if (edges.length) {
    const last = edges.length + 1;
    const t = cs.addRow([
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      { formula: `SUM(G2:G${last})`, result: totalM },
      '',
      {
        formula: `SUM(I2:I${last})`,
        result: edges.reduce(
          (a, e) => a + round1(e.lengthMeters) * unitFor(e.voltage),
          0
        ),
      },
    ]);
    t.font = { bold: true };
  }

  // ---------- Customer connections ----------
  const cc = wb.addWorksheet('Customer Connections');
  addTable(cc, [
    { header: 'Customer', width: 18 },
    { header: 'Latitude', width: 14, fmt: '0.000000' },
    { header: 'Longitude', width: 14, fmt: '0.000000' },
    { header: 'Connected to', width: 22 },
    { header: 'Drop length (m)', width: 14, fmt: M },
    { header: 'Wire distance from source (m)', width: 18, fmt: M },
    { header: 'Status', width: 16 },
  ]);
  terminals.forEach((t) => {
    const nb = adj.get(t.index)!;
    const first = nb[0];
    cc.addRow([
      t.name,
      t.lat,
      t.lng,
      nb.length ? nb.map((x) => byIndex.get(x.to)!.name).join(', ') : '—',
      first ? round1(first.len) : '—',
      routes.has(t.index) ? round1(routes.get(t.index)!) : '—',
      routes.has(t.index) ? 'Connected' : 'NOT CONNECTED',
    ]);
  });
  if (terminals.length === 0) cc.addRow(['No customers in this design']);

  // ---------- Network check ----------
  const nc = wb.addWorksheet('Network Check');
  addTable(nc, [
    { header: 'Severity', width: 12 },
    { header: 'Category', width: 18 },
    { header: 'Issue', width: 40 },
    { header: 'Detail', width: 70 },
  ]);
  const issues = validateNetwork(input.nodes, input.edges, input.limits);
  if (issues.length === 0) nc.addRow(['OK', '', 'No issues found', '']);
  issues.forEach((i) =>
    nc.addRow([i.severity.toUpperCase(), i.category, i.title, i.detail])
  );
  nc.addRow([]);
  nc.addRow(['Length checks allow a tolerance of under 0.1 m.']).font = {
    italic: true,
    color: { argb: 'FF6B7280' },
  };

  return wb;
}
