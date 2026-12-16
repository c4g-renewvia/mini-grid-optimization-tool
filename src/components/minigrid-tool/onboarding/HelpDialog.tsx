'use client';

import { HelpCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartTour: () => void;
  onLoadExample: () => void;
}

const workflow = [
  ['Define markers', 'Click the map, upload a CSV/KML, or generate a sample.'],
  ['Set constraints', 'Choose the maximum and minimum wire lengths.'],
  ['Run the solver', 'It places poles and connects terminals at lowest cost.'],
  ['Refine', 'Drag markers or delete edges; the "Yours" cost updates live.'],
  ['Validate & export', 'Check the network, then download KML or Excel.'],
];

const tips = [
  'Click a marker\u2019s \u00d7 to delete it; click an edge to delete it.',
  'Edges cannot exceed the length constraints you set.',
  'Made a mistake? Undo with Ctrl/Cmd+Z and redo with Ctrl/Cmd+Shift+Z, or use the map buttons.',
  'Sign in to save and reload mini-grids.',
];

export function HelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type='button'
      data-tour='help'
      onClick={onClick}
      aria-label='Help'
      title='Help & tutorial'
      className='flex h-9 w-9 items-center justify-center rounded-full text-emerald-700 transition-colors hover:bg-zinc-100 dark:text-emerald-400 dark:hover:bg-zinc-800'
    >
      <HelpCircle className='h-6 w-6' />
    </button>
  );
}

export default function HelpDialog({
  open,
  onOpenChange,
  onStartTour,
  onLoadExample,
}: HelpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='z-[100] max-h-[85vh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>How to use the tool</DialogTitle>
          <DialogDescription>
            Design a low-cost mini-grid in five steps.
          </DialogDescription>
        </DialogHeader>

        <ol className='space-y-2'>
          {workflow.map(([title, text], i) => (
            <li key={title} className='flex gap-3 text-sm'>
              <span className='flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white'>
                {i + 1}
              </span>
              <span>
                <strong>{title}.</strong> {text}
              </span>
            </li>
          ))}
        </ol>

        <div className='rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-900/70 dark:bg-emerald-950/40'>
          <h3 className='mb-1 font-semibold'>Sign in &amp; Google Maps key</h3>
          <p className='text-zinc-700 dark:text-zinc-200'>
            Sign in (top of the sidebar) to save your work. Then open your user
            menu and choose <strong>Google Maps API Key</strong> to add your own
            key. The map still works without one, but it will show a &ldquo;For
            development purposes only&rdquo; watermark.
          </p>
        </div>

        <div>
          <h3 className='mb-1 text-sm font-semibold'>Tips</h3>
          <ul className='list-disc space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-300'>
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>

        <div className='flex flex-wrap gap-2 pt-2'>
          <button
            type='button'
            onClick={() => {
              onOpenChange(false);
              onStartTour();
            }}
            className='rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700'
          >
            Replay tour
          </button>
          <button
            type='button'
            onClick={() => {
              onOpenChange(false);
              onLoadExample();
            }}
            className='rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800'
          >
            Load example data
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
