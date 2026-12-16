'use client';

interface MapDisplayControlsProps {
  allowDragTerminals: boolean;
  onAllowDragTerminalsChange: (_allow: boolean) => void;
  insertPolesOnDrag: boolean;
  onInsertPolesOnDragChange: (_insert: boolean) => void;
  showEdgeLengths: boolean;
  onShowEdgeLengthsChange: (_show: boolean) => void;
  showMarkerLabels: boolean;
  onShowMarkerLabelsChange: (_show: boolean) => void;
}

export default function MapDisplayControls({
  allowDragTerminals,
  onAllowDragTerminalsChange,
  insertPolesOnDrag,
  onInsertPolesOnDragChange,
  showEdgeLengths,
  onShowEdgeLengthsChange,
  showMarkerLabels,
  onShowMarkerLabelsChange,
}: MapDisplayControlsProps) {
  return (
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
            (<span className='text-yellow-600 dark:text-yellow-400'>Poles</span>{' '}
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
            <span className='text-yellow-600 dark:text-yellow-400'>poles</span>{' '}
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
  );
}
