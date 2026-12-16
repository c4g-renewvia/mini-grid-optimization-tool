'use client';

interface MapControlsProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onLocalOptimize: () => void;
  onReconnectGraph: () => void; // ← NEW
  onRestoreBaseline: () => void;
  canRestoreBaseline: boolean;
  onReset: () => void;
  onClear: () => void;
  canClear: boolean;
  hasData: boolean;
  sidebarOpen?: boolean;
  isOptimizing?: boolean;
}

export default function MapControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onLocalOptimize,
  onReconnectGraph, // ← NEW
  onRestoreBaseline,
  canRestoreBaseline,
  onReset,
  onClear,
  canClear,
  hasData,
  sidebarOpen = false,
  isOptimizing = false,
}: MapControlsProps) {
  return (
    <div
      data-tour='map-controls'
      className={`fixed bottom-4 left-4 z-50 grid w-[calc(100vw-2rem)] grid-cols-2 gap-2 transition-all duration-300 md:right-40 md:bottom-5 md:left-auto md:flex md:w-auto md:grid-cols-none md:flex-row md:items-center ${
        sidebarOpen ? 'hidden md:flex' : 'grid md:flex'
      }`}
    >
      {/* Reconnect Graph Button - Teal (NEW - placed LEFTMOST) */}
      <button
        onClick={onReconnectGraph}
        disabled={!hasData || isOptimizing}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-teal-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-teal-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:gap-2 md:px-6 md:py-3 md:text-sm'
        title='Reconnect graph using SimpleMSTSolver with steinerize=true and existing poles'
      >
        {isOptimizing ? (
          <>
            <svg
              className='h-4 w-4 animate-spin'
              xmlns='http://www.w3.org/2000/svg'
              fill='none'
              viewBox='0 0 24 24'
            >
              <circle
                className='opacity-25'
                cx='12'
                cy='12'
                r='10'
                stroke='currentColor'
                strokeWidth='4'
              ></circle>
              <path
                className='opacity-75'
                fill='currentColor'
                d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z'
              ></path>
            </svg>
            <span>Reconnecting...</span>
          </>
        ) : (
          <>
            <svg
              xmlns='http://www.w3.org/2000/svg'
              className='h-4 w-4'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              strokeWidth={2.5}
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M13 10V3L4 14h7v7l9-11h-7z'
              />
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9'
              />
            </svg>
            <span>Reconnect Graph</span>
          </>
        )}
      </button>

      {/* Local Optimize Button - Blue */}
      <button
        onClick={onLocalOptimize}
        disabled={!hasData || isOptimizing}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-blue-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:gap-2 md:px-6 md:py-3 md:text-sm'
        title='Run local optimization to fine-tune pole positions'
      >
        {isOptimizing ? (
          <>
            <svg
              className='h-4 w-4 animate-spin'
              xmlns='http://www.w3.org/2000/svg'
              fill='none'
              viewBox='0 0 24 24'
            >
              <circle
                className='opacity-25'
                cx='12'
                cy='12'
                r='10'
                stroke='currentColor'
                strokeWidth='4'
              ></circle>
              <path
                className='opacity-75'
                fill='currentColor'
                d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z'
              ></path>
            </svg>
            <span>Optimizing...</span>
          </>
        ) : (
          <>
            <svg
              xmlns='http://www.w3.org/2000/svg'
              className='h-4 w-4'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              strokeWidth={2.5}
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132z'
              />
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 4.01V8'
              />
            </svg>
            <span>Local Optimization</span>
          </>
        )}
      </button>

      {/* Undo Button */}
      <button
        onClick={onUndo}
        disabled={!canUndo}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-amber-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-amber-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:gap-2 md:px-5 md:py-3 md:text-sm'
        title='Undo (Ctrl/Cmd + Z)'
      >
        <svg
          xmlns='http://www.w3.org/2000/svg'
          className='h-4 w-4'
          fill='none'
          viewBox='0 0 24 24'
          stroke='currentColor'
          strokeWidth={2.5}
        >
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            d='M3 10h10a8 8 0 018 8v2M3 10l6 6 6-6'
          />
        </svg>
        <span>Undo</span>
      </button>

      {/* Redo Button */}
      <button
        onClick={onRedo}
        disabled={!canRedo}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-amber-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-amber-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:gap-2 md:px-5 md:py-3 md:text-sm'
        title='Redo (Ctrl/Cmd + Shift + Z)'
      >
        <svg
          xmlns='http://www.w3.org/2000/svg'
          className='h-4 w-4'
          fill='none'
          viewBox='0 0 24 24'
          stroke='currentColor'
          strokeWidth={2.5}
        >
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            d='M21 10h-10a8 8 0 00-8 8v2m18-10l-6 6-6-6'
          />
        </svg>
        <span>Redo</span>
      </button>

      {/* Restore Baseline Button */}
      <button
        onClick={onRestoreBaseline}
        disabled={!canRestoreBaseline || isOptimizing}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-purple-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-purple-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:gap-2 md:px-5 md:py-3 md:text-sm'
        title='Restore the original solver layout, discarding manual edits (can be undone)'
      >
        <svg
          xmlns='http://www.w3.org/2000/svg'
          className='h-4 w-4'
          fill='none'
          viewBox='0 0 24 24'
          stroke='currentColor'
          strokeWidth={2.5}
        >
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            d='M3 12a9 9 0 109-9 9 9 0 00-6.36 2.64L3 8m0-5v5h5'
          />
        </svg>
        <span>Baseline</span>
      </button>

      {/* Reset Button */}
      <button
        onClick={onReset}
        disabled={!hasData}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-red-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-red-500 active:scale-95 disabled:opacity-50 md:w-auto md:gap-2 md:px-6 md:py-3 md:text-sm dark:text-white'
        title='Restore original markers and remove calculated lines and costs'
      >
        <svg
          xmlns='http://www.w3.org/2000/svg'
          className='h-4 w-4'
          fill='none'
          stroke='currentColor'
          viewBox='0 0 24 24'
          strokeWidth={2.5}
        >
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'
          />
        </svg>
        <span>Reset</span>
      </button>

      <button
        onClick={onClear}
        disabled={!canClear || isOptimizing}
        className='flex w-full items-center justify-center gap-1.5 rounded-2xl bg-red-600 px-3 py-2 text-[11px] font-medium text-white shadow-2xl transition-all hover:bg-red-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:gap-2 md:px-6 md:py-3 md:text-sm dark:text-white'
        title='Clear all markers, lines, and calculated costs (can be undone)'
      >
        <svg
          xmlns='http://www.w3.org/2000/svg'
          className='h-4 w-4'
          fill='none'
          stroke='currentColor'
          viewBox='0 0 24 24'
          strokeWidth={2.5}
        >
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            d='M6 7h12M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5m4-5v5'
          />
        </svg>
        <span>Clear</span>
      </button>
    </div>
  );
}
