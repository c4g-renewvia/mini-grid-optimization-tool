'use client';

import type { MiniGridNode, MiniGridRun } from '@/types/minigrid';
import SectionHeader from './SectionHeader';

interface SavedGridsSectionProps {
  savedRuns: MiniGridRun[];
  loadingSaved: boolean;
  onLoadRun: (_run: MiniGridRun) => void;
  onDeleteRun: (_runId: string, _runName?: string) => void;
  onSave: () => void;
  isAuthenticated: boolean;
  saving: boolean;
}

const countByType = (run: MiniGridRun, type: MiniGridNode['type']) =>
  run.miniGridNodes?.filter((n) => n.type === type).length ?? 0;

export default function SavedGridsSection({
  savedRuns,
  loadingSaved,
  onLoadRun,
  onDeleteRun,
  onSave,
  isAuthenticated,
  saving,
}: SavedGridsSectionProps) {
  return (
    <section>
      <SectionHeader title={`Saved Mini-grids (${savedRuns.length}/10)`} />
      <button
        onClick={onSave}
        disabled={saving || savedRuns.length >= 10}
        className='mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50'
      >
        <span>💾</span> Save to My Mini-Grids
      </button>
      {!isAuthenticated && (
        <p className='mb-3 text-center text-xs text-zinc-500 dark:text-zinc-400'>
          Sign in to save your mini-grid
        </p>
      )}
      {isAuthenticated && savedRuns.length >= 10 && (
        <p className='mb-3 text-center text-xs text-zinc-500 dark:text-zinc-400'>
          Limit reached — delete a saved mini-grid to save another
        </p>
      )}

      <div className='rounded-xl border border-zinc-200 bg-white p-6 backdrop-blur-sm dark:border-zinc-700 dark:bg-zinc-900/50'>
        {loadingSaved ? (
          <p className='py-8 text-center text-sm text-emerald-600 dark:text-emerald-400'>
            Loading saved runs...
          </p>
        ) : savedRuns.length === 0 ? (
          <p className='py-8 text-center text-sm text-zinc-500 italic dark:text-zinc-400'>
            No saved mini-grids yet. Solve a network and save it!
          </p>
        ) : (
          <div className='scrollbar-thin scrollbar-thumb-zinc-300 scrollbar-track-zinc-100 dark:scrollbar-thumb-zinc-700 dark:scrollbar-track-zinc-900/50 -mr-2 max-h-96 overflow-y-auto pr-2'>
            <div className='grid gap-4'>
              {savedRuns.map((run) => (
                <div
                  key={run.id}
                  className='group relative cursor-pointer rounded-lg border border-zinc-200 bg-white p-4 transition-all hover:border-emerald-500 hover:bg-emerald-50 dark:border-zinc-800/60 dark:bg-zinc-950/40 dark:hover:border-emerald-700/50 dark:hover:bg-zinc-900/60'
                  onClick={() => onLoadRun(run)}
                >
                  {/* Delete Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteRun(run.id, run.name);
                    }}
                    className='absolute top-3 right-3 rounded-full bg-red-100 p-1.5 text-red-600 transition hover:bg-red-200 dark:bg-red-900/60 dark:text-red-300 dark:hover:bg-red-900 dark:hover:text-red-200'
                    title='Delete this run'
                  >
                    <svg
                      className='h-4 w-4'
                      fill='none'
                      stroke='currentColor'
                      viewBox='0 0 24 24'
                    >
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M6 18L18 6M6 6l12 12'
                      />
                    </svg>
                  </button>

                  <h4 className='truncate font-medium text-emerald-700 group-hover:text-emerald-600 dark:text-emerald-300/90 dark:group-hover:text-emerald-200'>
                    {run.name || 'Untitled Mini-Grid'}
                  </h4>

                  <p className='mt-1 text-xs text-zinc-500 dark:text-zinc-400'>
                    {run.fileName
                      ? `File: ${run.fileName}`
                      : 'Generated test data'}
                  </p>

                  <p className='mt-1 text-xs text-zinc-600 dark:text-zinc-500'>
                    {new Date(run.createdAt).toLocaleString()}
                    <br />
                    {countByType(run, 'terminal')} terminals •{' '}
                    {countByType(run, 'pole')} poles •{' '}
                    {Math.round(run.costBreakdown.totalMeters).toLocaleString()}{' '}
                    m wire •{' '}
                    <span className='font-medium text-emerald-600 dark:text-green-400'>
                      ${run.costBreakdown.grandTotal.toLocaleString()}
                    </span>
                    {run.lengthConstraints && (
                      <span className='mt-0.5 block'>
                        pole–pole ≤{' '}
                        {run.lengthConstraints.low.poleToPoleMaxLength} m,
                        pole–terminal{' '}
                        {run.lengthConstraints.low.poleToTerminalMinLength}–
                        {run.lengthConstraints.low.poleToTerminalMaxLength} m
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
