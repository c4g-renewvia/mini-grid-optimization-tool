'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { SolverInfo } from '@/types/minigrid';

interface SolverGuideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  solvers: { name: string; info?: SolverInfo | null }[];
  selectedSolverName: string;
  onSelect: (name: string) => void;
}

export default function SolverGuideDialog({
  open,
  onOpenChange,
  solvers,
  selectedSolverName,
  onSelect,
}: SolverGuideDialogProps) {
  const entries = solvers.flatMap((s) =>
    s.info ? [[s.name, s.info] as const] : []
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='z-[100] max-h-[85vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Which solver should I use?</DialogTitle>
          <DialogDescription>
            Not sure? Run the quick baseline first, then try another solver to
            see if it lowers your cost.
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-3'>
          {entries.map(([name, info]) => (
            <div
              key={name}
              className={`rounded-xl border p-4 text-sm ${
                name === selectedSolverName
                  ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/30'
                  : 'border-zinc-200 dark:border-zinc-700'
              }`}
            >
              <div className='flex items-center justify-between gap-2'>
                <h3 className='font-bold'>{info.label}</h3>
                <span className='rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'>
                  {info.speed}
                </span>
              </div>
              <p className='mt-1 text-zinc-600 dark:text-zinc-300'>
                {info.how_it_works}
              </p>
              <p className='mt-1 text-xs text-zinc-500 dark:text-zinc-400'>
                <strong>Best for:</strong> {info.best_for}
              </p>
              {info.note && (
                <p className='mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'>
                  <strong>Note:</strong> {info.note}
                </p>
              )}
              <button
                type='button'
                onClick={() => {
                  onSelect(name);
                  onOpenChange(false);
                }}
                className='mt-2 rounded-md border border-purple-600 px-3 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-100 dark:text-purple-300 dark:hover:bg-purple-900/40'
              >
                {name === selectedSolverName ? 'Selected' : 'Use this solver'}
              </button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
