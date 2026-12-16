import { HelpButton } from '@/components/minigrid-tool/onboarding/HelpDialog';
import { SidebarUserMenu } from '@/components/minigrid-tool/SidebarUserMenu';

interface SidebarHeaderProps {
  solverCost: number;
  liveCost: number;
  onOpenHelp: () => void;
}

const formatWholeDollars = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 0 });

/** Solver vs. current cost comparison, plus help and account menu. */
export default function SidebarHeader({
  solverCost,
  liveCost,
  onOpenHelp,
}: SidebarHeaderProps) {
  const delta = liveCost - solverCost;

  return (
    <div className='flex h-20 items-center justify-between border-b border-zinc-200 bg-white px-6 dark:border-zinc-700 dark:bg-zinc-950'>
      <div className='flex items-center gap-4 pl-12 text-xs'>
        <div>
          <p className='text-[10px] font-semibold tracking-wide text-purple-600 uppercase dark:text-purple-400'>
            Solver
          </p>
          <p className='text-sm font-bold'>${formatWholeDollars(solverCost)}</p>
        </div>
        <div>
          <p className='text-[10px] font-semibold tracking-wide text-emerald-600 uppercase dark:text-emerald-400'>
            Yours
          </p>
          <p className='text-sm font-bold'>${formatWholeDollars(liveCost)}</p>
        </div>
        <div>
          <p className='text-[10px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400'>
            Δ
          </p>
          <p
            className={`text-sm font-bold ${
              delta <= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {delta > 0 ? '+' : '-'}${formatWholeDollars(Math.abs(delta))}
          </p>
        </div>
      </div>

      <div
        data-tour='account'
        className='flex flex-shrink-0 items-center gap-2'
      >
        <HelpButton onClick={onOpenHelp} />
        <SidebarUserMenu />
      </div>
    </div>
  );
}
