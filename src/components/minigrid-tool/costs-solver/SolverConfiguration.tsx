'use client';

import React, { useState } from 'react';
import { MiniGridNode, SolverInfo } from '@/types/minigrid';
import SolverGuideDialog from './SolverGuideDialog';

interface SolverParam {
  name: string;
  type?: string; // Accommodates 'integer', 'float', 'number', 'bool', 'string', etc.
  default: any; // Changed from number to any
  min?: number;
  max?: number;
  options?: string[]; // Added to support dropdown lists
  description?: string;
}

interface Solvers {
  name: string;
  params: SolverParam[];
  info?: SolverInfo | null;
}

interface SolverConfigurationProps {
  solvers: Solvers[];
  selectedSolverName: string;
  onSolverChange: (_solverName: string) => void;
  paramValues: Record<string, any>; // Changed from number to any
  onParamChange: (_paramName: string, _value: any) => void; // Changed value to any
  useExistingPoles: boolean;
  onUseExistingPolesChange: (_use: boolean) => void;
  poleCount: number;
  onRunSolver: () => void;
  computing: boolean;
  calcError?: string | null;
  miniGridNodes: MiniGridNode[];
  solverElapsedSeconds: number | null;
}

export default function SolverConfiguration({
  solvers,
  selectedSolverName,
  onSolverChange,
  paramValues,
  onParamChange,
  useExistingPoles,
  onUseExistingPolesChange,
  poleCount,
  onRunSolver,
  computing,
  calcError,
  miniGridNodes,
  solverElapsedSeconds,
}: SolverConfigurationProps) {
  const formatElapsed = (seconds: number) => {
    const wholeSeconds = Math.floor(seconds);
    const minutes = Math.floor(wholeSeconds / 60);
    const remainingSeconds = wholeSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  };

  const [guideOpen, setGuideOpen] = useState(false);
  const selectedSolver = solvers.find((s) => s.name === selectedSolverName);
  const selectedInfo = selectedSolver?.info;

  const field =
    'w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';
  const checkbox =
    'h-4 w-4 rounded border-zinc-300 bg-white text-purple-600 focus:ring-purple-500 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800';

  return (
    <div className='rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900/50'>
      {/* Solver selector + run button on one row */}
      <div className='flex items-stretch gap-2'>
        <select
          id='solver-select'
          aria-label='Select solver'
          value={selectedSolverName}
          onChange={(e) => onSolverChange(e.target.value)}
          disabled={computing}
          className='min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
        >
          <option value='' disabled>
            Choose a solver...
          </option>
          {solvers.map((solver) => (
            <option key={solver.name} value={solver.name}>
              {solver.info?.label ?? solver.name}
            </option>
          ))}
        </select>

        <button
          onClick={onRunSolver}
          disabled={
            computing || !selectedSolverName || miniGridNodes.length === 0
          }
          className='relative shrink-0 overflow-hidden rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-purple-900/30 transition-all hover:from-purple-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-75'
        >
          {computing ? (
            <span className='inline-flex items-center gap-2'>
              <span className='h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent' />
              {formatElapsed(solverElapsedSeconds ?? 0)}
            </span>
          ) : (
            'Run Solver'
          )}
        </button>
      </div>

      {/* Plain-language explanation of the selected solver */}
      <div className='mt-2 rounded-lg bg-zinc-50 p-2.5 text-xs text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-300'>
        {selectedInfo ? (
          <>
            <p>
              <strong>{selectedInfo.label}:</strong> {selectedInfo.summary}
            </p>
            <p className='mt-0.5 text-zinc-500 dark:text-zinc-400'>
              Best for: {selectedInfo.best_for}
            </p>
            {selectedInfo.note && (
              <p className='mt-1 rounded-md bg-amber-50 px-2 py-1 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'>
                <strong>Note:</strong> {selectedInfo.note}
              </p>
            )}
          </>
        ) : (
          <p>Choose a solver to see how it works.</p>
        )}
        <button
          type='button'
          onClick={() => setGuideOpen(true)}
          className='mt-1 font-semibold text-purple-600 hover:underline dark:text-purple-400'
        >
          Compare solvers
        </button>
      </div>
      <SolverGuideDialog
        open={guideOpen}
        onOpenChange={setGuideOpen}
        solvers={solvers}
        selectedSolverName={selectedSolverName}
        onSelect={onSolverChange}
      />

      {/* Status */}
      <p className='mt-2 text-xs text-zinc-500 dark:text-zinc-400'>
        {solverElapsedSeconds !== null && !computing ? (
          <span className='font-medium text-zinc-700 dark:text-zinc-300'>
            Completed in {formatElapsed(solverElapsedSeconds)} ·{' '}
          </span>
        ) : null}
        Can take minutes to hours · Beta · Low voltage only · Single power
        source
      </p>

      {calcError && (
        <p className='mt-2 text-sm font-medium text-red-600 dark:text-red-400'>
          {calcError}
        </p>
      )}

      {/* Dynamic Parameters */}
      {selectedSolver && selectedSolver.params?.length > 0 && (
        <div className='mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800'>
          {selectedSolver.params.map((param) => {
            const val = paramValues[param.name] ?? param.default;
            const isBool = param.type === 'bool' || param.type === 'boolean';
            const isNumber =
              param.type === 'integer' ||
              param.type === 'float' ||
              param.type === 'number';

            return (
              <div key={param.name} title={param.description}>
                {isBool ? (
                  <label className='flex h-full cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300'>
                    <input
                      type='checkbox'
                      checked={!!val}
                      onChange={(e) =>
                        onParamChange(param.name, e.target.checked)
                      }
                      disabled={computing}
                      className={checkbox}
                    />
                    {param.name}
                  </label>
                ) : (
                  <>
                    <label
                      htmlFor={`param-${param.name}`}
                      className='mb-0.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300'
                    >
                      {param.name}
                      <span className='ml-1 font-normal text-zinc-400'>
                        ({String(param.default)})
                      </span>
                    </label>
                    {param.options && param.options.length > 0 ? (
                      <select
                        id={`param-${param.name}`}
                        value={val}
                        onChange={(e) =>
                          onParamChange(param.name, e.target.value)
                        }
                        disabled={computing}
                        className={field}
                      >
                        {param.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={`param-${param.name}`}
                        type={isNumber ? 'number' : 'text'}
                        step={
                          param.type === 'integer'
                            ? 1
                            : isNumber
                              ? 0.01
                              : undefined
                        }
                        value={val}
                        onChange={(e) =>
                          onParamChange(param.name, e.target.value)
                        }
                        disabled={computing}
                        className={field}
                      />
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {poleCount > 0 && (
        <label
          htmlFor='use-poles'
          className='mt-3 flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300'
        >
          <input
            type='checkbox'
            id='use-poles'
            checked={useExistingPoles}
            onChange={(e) => onUseExistingPolesChange(e.target.checked)}
            disabled={computing}
            className={checkbox}
          />
          Use existing poles ({poleCount} detected)
        </label>
      )}
    </div>
  );
}
