import React from 'react';

interface SectionHeaderProps {
  step?: number;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export default function SectionHeader({
  step,
  title,
  subtitle,
  action,
}: SectionHeaderProps) {
  return (
    <div className='mb-4 flex items-center gap-3'>
      {step !== undefined && (
        <span className='flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white'>
          {step}
        </span>
      )}
      <div className='min-w-0 flex-1'>
        <h2 className='text-base font-bold text-zinc-900 dark:text-white'>
          {title}
        </h2>
        {subtitle && (
          <p className='text-xs text-zinc-500 dark:text-zinc-400'>{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}
