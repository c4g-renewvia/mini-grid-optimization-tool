'use client';

import React from 'react';
import { computeLiveTotal } from './costs';
import type { CostBreakdown, MiniGridNode } from '@/types/minigrid';

export interface SolverSnapshot {
  total: number;
  poleCount: number;
  lowMeters: number;
  highMeters: number;
  terminalCount: number;
  poleUnit: number;
  lowUnit: number;
  highUnit: number;
}

interface ExportSummaryProps {
  solverSnapshot?: SolverSnapshot | null;
  costBreakdown: CostBreakdown;
  solverOriginalCost: number;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
  onPoleCostChange: (_value: number) => void;
  onLowVoltageCostChange: (_value: number) => void;
  onHighVoltageCostChange: (_value: number) => void;
  onRandomCosts: () => void;
  miniGridNodes: MiniGridNode[];
  solverElapsedSeconds: number | null;
  allowDragTerminals: boolean;
  onAllowDragTerminalsChange: (_allow: boolean) => void;
  insertPolesOnDrag: boolean;
  onInsertPolesOnDragChange: (_insert: boolean) => void;
  showEdgeLengths: boolean;
  onShowEdgeLengthsChange: (_show: boolean) => void;
  showMarkerLabels: boolean;
  onShowMarkerLabelsChange: (_show: boolean) => void;
  onDownloadKml: () => void;
  onDownloadExcel: () => void;
  computingMiniGrid: boolean;
  networkCheck?: React.ReactNode;
}

const round1 = (m: number) => Math.round(m * 10) / 10;

const formatMeters = (m: number) =>
  m.toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const formatKm = (m: number) =>
  (m / 1000).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatUSD = (v: number) =>
  v.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDelta = (v: number) =>
  `${v > 0.005 ? '+' : v < -0.005 ? '-' : ''}$${formatUSD(Math.abs(v))}`;

const deltaColor = (v: number | null) =>
  v === null || Math.abs(v) < 0.005
    ? 'text-zinc-500 dark:text-zinc-400'
    : v < 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-red-600 dark:text-red-400';

const formatElapsed = (seconds: number) => {
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainingSeconds = wholeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
};

export default function ExportSummary({
  solverSnapshot = null,
  costBreakdown,
  solverOriginalCost,
  poleCost,
  lowVoltageCost,
  highVoltageCost,
  onPoleCostChange,
  onLowVoltageCostChange,
  onHighVoltageCostChange,
  onRandomCosts,
  miniGridNodes,
  solverElapsedSeconds,
  allowDragTerminals,
  onAllowDragTerminalsChange,
  insertPolesOnDrag,
  onInsertPolesOnDragChange,
  showEdgeLengths, // ← NEW
  onShowEdgeLengthsChange, // ← NEW
  showMarkerLabels,
  onShowMarkerLabelsChange,
  onDownloadKml,
  onDownloadExcel,
  computingMiniGrid,
  networkCheck,
}: ExportSummaryProps) {
  const poleCount = miniGridNodes.filter((n) => n.type === 'pole').length;
  const terminalCount = miniGridNodes.filter(
    (n) => n.type === 'terminal'
  ).length;
  // Derive from the same values shown in the Live Cost breakdown so the total always matches
  const liveTotal = computeLiveTotal({
    poleCount,
    lowMeters: costBreakdown.lowVoltageMeters,
    highMeters: costBreakdown.highVoltageMeters,
    poleCost,
    lowVoltageCost,
    highVoltageCost,
  });
  const costDiff = liveTotal - solverOriginalCost;

  const lowMeters = round1(costBreakdown.lowVoltageMeters);
  const highMeters = round1(costBreakdown.highVoltageMeters);
  const totalLiveMeters = lowMeters + highMeters;

  // Only trust the per-item solver snapshot while it still matches the baseline total
  const snapshot =
    solverSnapshot && Math.abs(solverSnapshot.total - solverOriginalCost) < 0.01
      ? solverSnapshot
      : null;
  const solverMeters = snapshot
    ? snapshot.lowMeters + snapshot.highMeters
    : null;

  const components = [
    {
      label: 'Poles',
      qty: poleCount.toLocaleString(),
      unit: poleCost,
      unitSuffix: ' each',
      barColor: 'bg-yellow-500',
      disabled: false,
      onChange: onPoleCostChange,
      cost: poleCount * poleCost,
      solverCost: snapshot ? snapshot.poleCount * snapshot.poleUnit : null,
    },
    {
      label: 'LV wire',
      qty: `${formatMeters(lowMeters)} m`,
      unit: lowVoltageCost,
      unitSuffix: '/m',
      barColor: 'bg-blue-500',
      disabled: false,
      onChange: onLowVoltageCostChange,
      cost: lowMeters * lowVoltageCost,
      solverCost: snapshot ? snapshot.lowMeters * snapshot.lowUnit : null,
    },
    {
      label: 'HV wire',
      qty: `${formatMeters(highMeters)} m`,
      unit: highVoltageCost,
      unitSuffix: '/m',
      barColor: 'bg-violet-500',
      disabled: true,
      onChange: onHighVoltageCostChange,
      cost: highMeters * highVoltageCost,
      solverCost: snapshot ? snapshot.highMeters * snapshot.highUnit : null,
    },
  ];

  const solverTerminals =
    snapshot?.terminalCount ?? costBreakdown.solverTerminalCount ?? 0;
  const ratio = (total: number, d: number) => (d > 0 ? total / d : null);

  type Row = {
    label: string;
    base: number | null;
    live: number | null;
    fmt: (_v: number) => string;
    group?: string;
  };
  const usd = (v: number) => `$${formatUSD(v)}`;
  const rows: Row[] = [
    {
      group: 'Quantities',
      label: 'Poles',
      base: snapshot?.poleCount ?? null,
      live: poleCount,
      fmt: (v) => v.toLocaleString(),
    },
    {
      label: 'LV wire',
      base: snapshot?.lowMeters ?? null,
      live: lowMeters,
      fmt: (v) => `${formatMeters(v)} m`,
    },
    {
      label: 'HV wire',
      base: snapshot?.highMeters ?? null,
      live: highMeters,
      fmt: (v) => `${formatMeters(v)} m`,
    },
    {
      label: 'Total length',
      base: solverMeters,
      live: totalLiveMeters,
      fmt: (v) => `${formatKm(v)} km`,
    },
    {
      label: 'Terminals',
      base: solverTerminals,
      live: terminalCount,
      fmt: (v) => v.toLocaleString(),
    },
    {
      group: 'Costs',
      label: 'Pole cost',
      base: components[0].solverCost,
      live: components[0].cost,
      fmt: usd,
    },
    {
      label: 'LV wire cost',
      base: components[1].solverCost,
      live: components[1].cost,
      fmt: usd,
    },
    {
      label: 'HV wire cost',
      base: components[2].solverCost,
      live: components[2].cost,
      fmt: usd,
    },
    {
      label: 'Total cost',
      base: solverOriginalCost,
      live: liveTotal,
      fmt: usd,
    },
    {
      group: 'Efficiency',
      label: 'Cost / connection',
      base: ratio(solverOriginalCost, solverTerminals),
      live: ratio(liveTotal, terminalCount),
      fmt: usd,
    },
    {
      label: 'Cost / km',
      base: solverMeters
        ? ratio(solverOriginalCost, solverMeters / 1000)
        : null,
      live: ratio(liveTotal, totalLiveMeters / 1000),
      fmt: usd,
    },
    {
      label: 'Wire / connection',
      base: solverMeters !== null ? ratio(solverMeters, solverTerminals) : null,
      live: ratio(totalLiveMeters, terminalCount),
      fmt: (v) => `${formatMeters(v)} m`,
    },
  ];
  const perKmRow = rows.find((r) => r.label === 'Cost / km');
  const kmRoseWithLessWire =
    solverMeters !== null &&
    totalLiveMeters < solverMeters - 0.05 &&
    perKmRow?.base != null &&
    perKmRow.live != null &&
    perKmRow.live > perKmRow.base + 0.005;
  const isNegative = costDiff <= 0;

  return (
    <div className='space-y-4'>
      {/* Map Display Controls - both checkboxes side-by-side */}
      <div className='rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900/50'>
        <div className='flex flex-wrap items-center gap-x-8 gap-y-4'>
          {/* Allow Dragging Terminals */}
          <div className='flex items-center gap-3'>
            <input
              type='checkbox'
              id='allow-drag-terminals'
              checked={allowDragTerminals}
              onChange={(e) => onAllowDragTerminalsChange(e.target.checked)}
              className='h-5 w-5 rounded border-zinc-300 bg-white text-purple-600 focus:ring-purple-500 dark:border-zinc-600 dark:bg-zinc-800'
            />
            <label
              htmlFor='allow-drag-terminals'
              className='cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300'
            >
              Allow dragging of{' '}
              <span className='font-semibold text-blue-600 dark:text-blue-400'>
                Terminals
              </span>{' '}
              (
              <span className='text-yellow-600 dark:text-yellow-400'>
                Poles
              </span>{' '}
              can always be dragged)
            </label>
          </div>

          {/* Insert poles when a drag exceeds the length limits */}
          <div className='flex items-center gap-3'>
            <input
              type='checkbox'
              id='insert-poles-on-drag'
              checked={insertPolesOnDrag}
              onChange={(e) => onInsertPolesOnDragChange(e.target.checked)}
              className='h-5 w-5 rounded border-zinc-300 bg-white text-purple-600 focus:ring-purple-500 dark:border-zinc-600 dark:bg-zinc-800'
            />
            <label
              htmlFor='insert-poles-on-drag'
              className='cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300'
            >
              Add{' '}
              <span className='text-yellow-600 dark:text-yellow-400'>
                poles
              </span>{' '}
              along the wire when dragged past the length limit
            </label>
          </div>

          {/* Show Marker Labels */}
          <div className='flex items-center gap-3'>
            <input
              type='checkbox'
              id='show-marker-labels'
              checked={showMarkerLabels}
              onChange={(e) => onShowMarkerLabelsChange(e.target.checked)}
              className='h-5 w-5 rounded border-zinc-300 bg-white text-purple-600 focus:ring-purple-500 dark:border-zinc-600 dark:bg-zinc-800'
            />
            <label
              htmlFor='show-marker-labels'
              className='cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300'
            >
              Show{' '}
              <span className='font-semibold text-blue-600 dark:text-blue-400'>
                Marker Labels
              </span>
            </label>
          </div>

          {/* Show Edge Lengths */}
          <div className='flex items-center gap-3'>
            <input
              type='checkbox'
              id='show-edge-lengths'
              checked={showEdgeLengths}
              onChange={(e) => onShowEdgeLengthsChange(e.target.checked)}
              className='h-5 w-5 rounded border-zinc-300 bg-white text-purple-600 focus:ring-purple-500 dark:border-zinc-600 dark:bg-zinc-800'
            />
            <label
              htmlFor='show-edge-lengths'
              className='cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300'
            >
              Show{' '}
              <span className='font-semibold text-blue-600 dark:text-blue-400'>
                Edge Lengths
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Unified Cost Summary Card */}
      <div className='overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900/50'>
        <div className='flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-700'>
          <h3 className='text-sm font-bold tracking-wide text-zinc-800 uppercase dark:text-zinc-100'>
            Cost Summary
          </h3>
          <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
            Solver time:{' '}
            {computingMiniGrid
              ? 'Solving...'
              : solverElapsedSeconds === null
                ? 'N/A'
                : formatElapsed(solverElapsedSeconds)}
          </span>
        </div>

        {/* Headline totals */}
        <div className='grid grid-cols-2 divide-x divide-zinc-200 dark:divide-zinc-700'>
          <div className='p-5 text-center'>
            <p className='text-[11px] font-bold tracking-widest text-purple-600 uppercase dark:text-purple-400'>
              Solver baseline
            </p>
            <p className='mt-1 text-2xl font-extrabold text-purple-700 dark:text-purple-300'>
              ${formatUSD(solverOriginalCost)}
            </p>
          </div>
          <div className='p-5 text-center'>
            <p className='text-[11px] font-bold tracking-widest text-emerald-600 uppercase dark:text-emerald-400'>
              Your layout
            </p>
            <p className='mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300'>
              ${formatUSD(liveTotal)}
            </p>
          </div>
        </div>

        {/* Difference banner */}
        <div
          className={`px-5 py-3 text-center text-sm font-semibold ${
            costDiff === 0
              ? 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
              : isNegative
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
          }`}
        >
          {formatDelta(costDiff)}
          {solverOriginalCost > 0 && costDiff !== 0 && (
            <span className='ml-1 font-normal'>
              ({((costDiff / solverOriginalCost) * 100).toFixed(1)}%)
            </span>
          )}
          <span className='ml-2 text-xs font-normal opacity-80'>
            {costDiff === 0
              ? 'Matches solver baseline'
              : isNegative
                ? 'Savings vs solver baseline'
                : 'Additional cost vs solver baseline'}
          </span>
        </div>

        {/* Component breakdown with editable unit costs */}
        <div className='px-5 pt-4 pb-2'>
          <div className='mb-2 flex items-center justify-between'>
            <h4 className='text-xs font-bold tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
              Unit costs &amp; breakdown
            </h4>
            <button
              type='button'
              onClick={onRandomCosts}
              className='text-[11px] text-emerald-600 hover:underline dark:text-emerald-400'
            >
              Use realistic values
            </button>
          </div>
          <div className='space-y-3'>
            {components.map((c) => {
              const delta =
                c.solverCost === null ? null : c.cost - c.solverCost;
              const share = liveTotal > 0 ? (c.cost / liveTotal) * 100 : 0;
              return (
                <div
                  key={c.label}
                  className='rounded-xl border border-zinc-200 p-3 dark:border-zinc-700'
                >
                  <div className='flex items-center justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='text-sm font-semibold text-zinc-800 dark:text-zinc-100'>
                        {c.label}
                      </p>
                      <p className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                        {c.qty}
                      </p>
                    </div>
                    <label className='flex items-center overflow-hidden rounded-lg border border-zinc-300 bg-white text-sm dark:border-zinc-600 dark:bg-zinc-900'>
                      <span className='bg-zinc-50 px-2 py-1.5 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'>
                        $
                      </span>
                      <input
                        type='number'
                        min='0'
                        step='any'
                        aria-label={`${c.label} unit cost`}
                        value={c.unit}
                        disabled={c.disabled}
                        onChange={(e) =>
                          c.onChange(parseFloat(e.target.value) || 0)
                        }
                        className='w-24 border-0 bg-transparent px-2 py-1.5 text-right text-zinc-900 focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-50 dark:text-white'
                      />
                      <span className='bg-zinc-50 px-2 py-1.5 text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'>
                        {c.unitSuffix}
                      </span>
                    </label>
                  </div>
                  <div className='mt-2 h-1.5 w-full overflow-hidden rounded bg-zinc-100 dark:bg-zinc-800'>
                    <div
                      className={`h-full ${c.barColor}`}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <div className='mt-2 flex items-baseline justify-between text-xs'>
                    <span className='text-zinc-500 dark:text-zinc-400'>
                      Solver{' '}
                      {c.solverCost === null
                        ? '—'
                        : `$${formatUSD(c.solverCost)}`}
                    </span>
                    <span className='text-sm font-bold text-zinc-800 dark:text-zinc-100'>
                      ${formatUSD(c.cost)}{' '}
                      <span className='text-[10px] font-normal text-zinc-500 dark:text-zinc-400'>
                        ({share.toFixed(0)}%)
                      </span>
                    </span>
                    <span className={`font-medium ${deltaColor(delta)}`}>
                      {delta === null ? '—' : formatDelta(delta)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Baseline vs modified comparison */}
        <div className='px-5 pt-2 pb-4'>
          <h4 className='mb-2 text-xs font-bold tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
            Baseline vs your layout
          </h4>
          <table className='w-full text-xs'>
            <thead>
              <tr className='text-[10px] tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
                <th className='py-1 text-left font-medium' />
                <th className='py-1 text-right font-medium'>Baseline</th>
                <th className='py-1 text-right font-medium'>Yours</th>
                <th className='py-1 text-right font-medium'>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const delta =
                  r.base === null || r.live === null ? null : r.live - r.base;
                const isTotal = r.label === 'Total cost';
                return (
                  <React.Fragment key={r.label}>
                    {r.group && (
                      <tr>
                        <td
                          colSpan={4}
                          className='pt-3 pb-1 text-[10px] font-bold tracking-widest text-zinc-400 uppercase'
                        >
                          {r.group}
                        </td>
                      </tr>
                    )}
                    <tr
                      className={`border-t border-zinc-100 dark:border-zinc-800 ${isTotal ? 'font-bold' : ''}`}
                    >
                      <td className='py-1.5 text-zinc-600 dark:text-zinc-300'>
                        {r.label}
                      </td>
                      <td className='py-1.5 text-right text-zinc-500 tabular-nums dark:text-zinc-400'>
                        {r.base === null ? '—' : r.fmt(r.base)}
                      </td>
                      <td className='py-1.5 text-right text-zinc-800 tabular-nums dark:text-zinc-100'>
                        {r.live === null ? 'N/A' : r.fmt(r.live)}
                      </td>
                      <td
                        className={`py-1.5 text-right tabular-nums ${deltaColor(delta === null ? null : Math.abs(delta) < 0.005 ? 0 : delta)}`}
                      >
                        {delta === null
                          ? '—'
                          : Math.abs(delta) < 0.005
                            ? '0'
                            : `${delta > 0 ? '+' : '-'}${r.fmt(Math.abs(delta))}`}
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
          {kmRoseWithLessWire && (
            <p className='mt-2 text-[10px] text-zinc-400 italic'>
              Cost / km can rise when wire is removed: poles add cost but no
              length. Total cost and cost / connection are better efficiency
              measures.
            </p>
          )}
        </div>

        {snapshot === null && (
          <p className='border-t border-zinc-200 px-5 py-3 text-[10px] text-zinc-500 italic dark:border-zinc-700 dark:text-zinc-400'>
            Per-item solver figures are unavailable for this session; run the
            solver again to compare item by item.
          </p>
        )}
      </div>

      {networkCheck}

      {/* Export Options */}
      <div className='overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900/50'>
        <div className='border-b border-zinc-200 px-5 py-3 dark:border-zinc-700'>
          <h3 className='text-sm font-bold tracking-wide text-zinc-800 uppercase dark:text-zinc-100'>
            Export
          </h3>
        </div>

        <div className='space-y-3 p-4'>
          <div className='grid grid-cols-2 gap-3'>
            <button
              onClick={onDownloadExcel}
              className='group flex flex-col items-start rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-zinc-700 dark:bg-zinc-800/50 dark:hover:border-emerald-500 dark:hover:bg-emerald-900/20'
            >
              <span className='text-xl'>📊</span>
              <span className='mt-1 text-sm font-semibold text-zinc-800 dark:text-zinc-100'>
                Excel workbook
              </span>
              <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                Costs, pole &amp; conductor schedules, checks
              </span>
            </button>

            <button
              onClick={onDownloadKml}
              className='group flex flex-col items-start rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left transition hover:border-purple-400 hover:bg-purple-50 dark:border-zinc-700 dark:bg-zinc-800/50 dark:hover:border-purple-500 dark:hover:bg-purple-900/20'
            >
              <span className='text-xl'>🌍</span>
              <span className='mt-1 text-sm font-semibold text-zinc-800 dark:text-zinc-100'>
                KML file
              </span>
              <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                Open the layout in Google Earth
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
