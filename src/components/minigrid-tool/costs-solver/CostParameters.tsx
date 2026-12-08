'use client';

import React from 'react';

interface CostParametersProps {
  // Maximum Length Constraints
  lowVoltagePoleToPoleMaxLength: number;
  lowVoltagePoleToTerminalMaxLength: number;
  highVoltagePoleToPoleLengthConstraint: number;
  highVoltagePoleToTerminalMaxLength: number;

  // Minimum Length Constraints
  lowVoltagePoleToTerminalMinLength: number;
  highVoltagePoleToTerminalMinLength: number;

  // Handlers
  onLowVoltagePoleToPoleChange: (_value: number) => void;
  onLowVoltagePoleToTerminalChange: (_value: number) => void; // Pole to Terminal (LV)
  onHighVoltagePoleToPoleChange: (_value: number) => void;
  onHighVoltagePoleToTerminalChange: (_value: number) => void; // Pole to Terminal (HV)

  onLowVoltagePoleToTerminalMinimumChange: (_value: number) => void;
  onHighVoltagePoleToTerminalMinimumChange: (_value: number) => void;
}

function NumberField({
  value,
  min,
  onCommit,
  disabled,
  className,
}: {
  value: number;
  min: number;
  onCommit: (_value: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  return (
    <input
      type='number'
      min={min}
      value={draft ?? (Number.isFinite(value) ? value : '')}
      disabled={disabled}
      className={className}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) onCommit(v);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

export default function CostParameters({
  // Max constraints
  lowVoltagePoleToPoleMaxLength,
  lowVoltagePoleToTerminalMaxLength,
  highVoltagePoleToPoleLengthConstraint,
  highVoltagePoleToTerminalMaxLength,

  // Min constraints
  lowVoltagePoleToTerminalMinLength,
  highVoltagePoleToTerminalMinLength,

  // Handlers
  onLowVoltagePoleToPoleChange,
  onLowVoltagePoleToTerminalChange,
  onHighVoltagePoleToPoleChange,
  onHighVoltagePoleToTerminalChange,

  onLowVoltagePoleToTerminalMinimumChange,
  onHighVoltagePoleToTerminalMinimumChange,
}: CostParametersProps) {
  const input =
    'w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-right text-sm text-zinc-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white';
  const label = 'text-xs text-zinc-600 dark:text-zinc-400';
  const none = (
    <span className='block text-right text-xs text-zinc-400'>—</span>
  );

  return (
    <div className='rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900/50'>
      <div className='grid grid-cols-[1fr_5rem_5rem] items-center gap-x-2 gap-y-2'>
        <div className='text-[11px] font-semibold tracking-wide text-zinc-400 uppercase'>
          Length limits (m)
        </div>
        <div className='text-right text-[11px] font-semibold tracking-wide text-zinc-400 uppercase'>
          Min
        </div>
        <div className='text-right text-[11px] font-semibold tracking-wide text-zinc-400 uppercase'>
          Max
        </div>

        <div className='col-span-3 mt-1 text-sm font-semibold text-amber-700 dark:text-amber-300'>
          Low voltage
        </div>
        <span className={label}>Pole → Pole</span>
        {none}
        <NumberField
          min={1}
          value={lowVoltagePoleToPoleMaxLength}
          onCommit={onLowVoltagePoleToPoleChange}
          className={input}
        />
        <span className={label}>Pole → Terminal</span>
        <NumberField
          min={0}
          value={lowVoltagePoleToTerminalMinLength}
          onCommit={onLowVoltagePoleToTerminalMinimumChange}
          className={input}
        />
        <NumberField
          min={1}
          value={lowVoltagePoleToTerminalMaxLength}
          onCommit={onLowVoltagePoleToTerminalChange}
          className={input}
        />

        <div className='col-span-3 mt-2 flex items-center gap-2 text-sm font-semibold text-zinc-400'>
          High voltage
          <span className='rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium dark:bg-zinc-800'>
            not in use
          </span>
        </div>
        <span className={label}>Pole → Pole</span>
        {none}
        <NumberField
          min={1}
          value={highVoltagePoleToPoleLengthConstraint}
          onCommit={onHighVoltagePoleToPoleChange}
          disabled
          className={input}
        />
        <span className={label}>Pole → Terminal</span>
        <NumberField
          min={0}
          value={highVoltagePoleToTerminalMinLength}
          onCommit={onHighVoltagePoleToTerminalMinimumChange}
          disabled
          className={input}
        />
        <NumberField
          min={1}
          value={highVoltagePoleToTerminalMaxLength}
          onCommit={onHighVoltagePoleToTerminalChange}
          disabled
          className={input}
        />
      </div>
    </div>
  );
}
