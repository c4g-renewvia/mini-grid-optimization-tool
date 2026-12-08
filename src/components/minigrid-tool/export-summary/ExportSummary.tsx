'use client';

import React from 'react';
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
  miniGridNodes: MiniGridNode[];
  solverElapsedSeconds: number | null;
  allowDragTerminals: boolean;
  onAllowDragTerminalsChange: (_allow: boolean) => void;
  showEdgeLengths: boolean;
  onShowEdgeLengthsChange: (_show: boolean) => void;
  showMarkerLabels: boolean;
  onShowMarkerLabelsChange: (_show: boolean) => void;
  onDownloadKml: () => void;
  onSaveToDatabase: () => void;
  isAuthenticated: boolean;
  savedRunsCount: number;
  computingMiniGrid: boolean;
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
  miniGridNodes,
  solverElapsedSeconds,
  allowDragTerminals,
  onAllowDragTerminalsChange,
  showEdgeLengths, // ← NEW
  onShowEdgeLengthsChange, // ← NEW
  showMarkerLabels,
  onShowMarkerLabelsChange,
  onDownloadKml,
  onSaveToDatabase,
  isAuthenticated,
  savedRunsCount,
  computingMiniGrid,
}: ExportSummaryProps) {
  const poleCount = miniGridNodes.filter((n) => n.type === 'pole').length;
  const terminalCount = miniGridNodes.filter(
    (n) => n.type === 'terminal'
  ).length;
  // Derive from the same values shown in the Live Cost breakdown so the total always matches
  const liveTotal =
    poleCount * poleCost +
    round1(costBreakdown.lowVoltageMeters) * lowVoltageCost +
    round1(costBreakdown.highVoltageMeters) * highVoltageCost;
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
      cost: poleCount * poleCost,
      solverCost: snapshot ? snapshot.poleCount * snapshot.poleUnit : null,
    },
    {
      label: 'LV wire',
      qty: `${formatMeters(lowMeters)} m`,
      unit: lowVoltageCost,
      unitSuffix: '/m',
      barColor: 'bg-blue-500',
      cost: lowMeters * lowVoltageCost,
      solverCost: snapshot ? snapshot.lowMeters * snapshot.lowUnit : null,
    },
    {
      label: 'HV wire',
      qty: `${formatMeters(highMeters)} m`,
      unit: highVoltageCost,
      unitSuffix: '/m',
      barColor: 'bg-violet-500',
      cost: highMeters * highVoltageCost,
      solverCost: snapshot ? snapshot.highMeters * snapshot.highUnit : null,
    },
  ];

  const solverTerminals =
    snapshot?.terminalCount ?? costBreakdown.solverTerminalCount ?? 0;
  const perConnection = (total: number, n: number) =>
    n > 0 ? `$${formatUSD(total / n)}` : 'N/A';
  const perKm = (total: number, m: number | null) =>
    m && m > 0 ? `$${formatUSD(total / (m / 1000))}` : 'N/A';
  const metrics = [
    {
      label: 'Per connection',
      live: perConnection(liveTotal, terminalCount),
      solver: perConnection(solverOriginalCost, solverTerminals),
    },
    {
      label: 'Per km',
      live: perKm(liveTotal, totalLiveMeters),
      solver: perKm(solverOriginalCost, solverMeters),
    },
    {
      label: 'Network length',
      live: `${formatKm(totalLiveMeters)} km`,
      solver: solverMeters === null ? 'N/A' : `${formatKm(solverMeters)} km`,
    },
  ];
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

        {/* Component breakdown */}
        <div className='px-5 pt-4 pb-2'>
          <h4 className='mb-2 text-xs font-bold tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
            Where the money goes
          </h4>
          <table className='w-full text-left text-xs text-zinc-700 dark:text-zinc-300'>
            <thead>
              <tr className='text-[10px] tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
                <th className='pb-1 font-semibold'>Item</th>
                <th className='pb-1 text-right font-semibold'>Solver</th>
                <th className='pb-1 text-right font-semibold'>Yours</th>
                <th className='pb-1 text-right font-semibold'>Change</th>
              </tr>
            </thead>
            <tbody>
              {components.map((c) => {
                const delta =
                  c.solverCost === null ? null : c.cost - c.solverCost;
                return (
                  <tr
                    key={c.label}
                    className='border-t border-zinc-100 align-top dark:border-zinc-800'
                  >
                    <td className='py-2'>
                      <span className='font-semibold'>{c.label}</span>
                      <span className='block text-[10px] text-zinc-500 dark:text-zinc-400'>
                        {c.qty} × ${formatUSD(c.unit)}
                        {c.unitSuffix}
                      </span>
                      <span className='block h-1.5 w-full overflow-hidden rounded bg-zinc-100 dark:bg-zinc-800'>
                        <span
                          className={`block h-full ${c.barColor}`}
                          style={{
                            width: `${liveTotal > 0 ? (c.cost / liveTotal) * 100 : 0}%`,
                          }}
                        />
                      </span>
                    </td>
                    <td className='py-2 text-right'>
                      {c.solverCost === null
                        ? '—'
                        : `$${formatUSD(c.solverCost)}`}
                    </td>
                    <td className='py-2 text-right font-semibold'>
                      ${formatUSD(c.cost)}
                      <span className='block text-[10px] font-normal text-zinc-500 dark:text-zinc-400'>
                        {liveTotal > 0
                          ? ((c.cost / liveTotal) * 100).toFixed(0)
                          : 0}
                        %
                      </span>
                    </td>
                    <td
                      className={`py-2 text-right font-medium ${deltaColor(delta)}`}
                    >
                      {delta === null ? '—' : formatDelta(delta)}
                    </td>
                  </tr>
                );
              })}
              <tr className='border-t-2 border-zinc-200 font-bold dark:border-zinc-700'>
                <td className='py-2'>Total</td>
                <td className='py-2 text-right'>
                  ${formatUSD(solverOriginalCost)}
                </td>
                <td className='py-2 text-right'>${formatUSD(liveTotal)}</td>
                <td className={`py-2 text-right ${deltaColor(costDiff)}`}>
                  {formatDelta(costDiff)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Key metrics */}
        <div className='grid grid-cols-3 gap-2 px-5 pt-2 pb-4'>
          {metrics.map((m) => (
            <div
              key={m.label}
              className='rounded-xl bg-zinc-50 p-3 text-center dark:bg-zinc-800/60'
            >
              <p className='text-[10px] tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
                {m.label}
              </p>
              <p className='mt-1 text-sm font-bold text-zinc-800 dark:text-zinc-100'>
                {m.live}
              </p>
              <p className='text-[10px] text-zinc-500 dark:text-zinc-400'>
                Solver: {m.solver}
              </p>
            </div>
          ))}
        </div>

        <p className='border-t border-zinc-200 px-5 py-3 text-[10px] text-zinc-500 italic dark:border-zinc-700 dark:text-zinc-400'>
          Costs cover poles and LV/HV conductors only, using the unit costs in
          the Costs section. Change them there to update every figure above.
          {snapshot === null &&
            ' Per-item solver figures are unavailable for this session; run the solver again to compare item by item.'}
        </p>
      </div>

      {/* Export Options */}
      <div className='pt-4'>
        <h3 className='mb-4 text-xl font-semibold text-emerald-700 dark:text-emerald-300'>
          Export Options
        </h3>
        <div className='flex flex-col gap-3'>
          <button
            onClick={onDownloadKml}
            className='w-full rounded-xl bg-purple-600 py-4 font-semibold text-white hover:bg-purple-700 disabled:opacity-50 dark:text-white'
          >
            📥 Download KML
          </button>

          <button
            onClick={onSaveToDatabase}
            disabled={computingMiniGrid || savedRunsCount >= 10}
            className='w-full rounded-xl bg-emerald-600 py-4 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 dark:text-white'
          >
            💾 Save to My Mini-Grids
          </button>

          {!isAuthenticated && (
            <p className='text-center text-xs text-zinc-500 dark:text-zinc-400'>
              Sign in to save your mini-grid
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
