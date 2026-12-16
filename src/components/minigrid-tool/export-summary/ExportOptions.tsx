'use client';

interface ExportOptionsProps {
  onDownloadKml: () => void;
  onDownloadExcel: () => void;
}

export default function ExportOptions({
  onDownloadKml,
  onDownloadExcel,
}: ExportOptionsProps) {
  return (
    <div
      data-tour='export-options'
      className='overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900/50'
    >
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
              Open the layout in Google Earth or other GIS programs
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
