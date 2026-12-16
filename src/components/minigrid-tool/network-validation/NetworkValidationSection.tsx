'use client';

import { useMemo } from 'react';
import SectionHeader from '../SectionHeader';
import type { MiniGridEdge, MiniGridNode } from '@/types/minigrid';
import {
  validateNetwork,
  type IssueCategory,
  type NetworkIssue,
  type ValidationLimits,
} from './validateNetwork';

interface NetworkValidationSectionProps {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  limits: ValidationLimits;
  onFocusNodes: (_nodeIndices: number[]) => void;
}

const CATEGORIES: { key: IssueCategory; label: string; ok: string }[] = [
  { key: 'source', label: 'Power source', ok: 'Single power source' },
  {
    key: 'disconnected',
    label: 'Disconnected',
    ok: 'Every terminal is connected to the source',
  },
  { key: 'loop', label: 'Loops', ok: 'No unnecessary loops' },
  {
    key: 'inefficient',
    label: 'Inefficient connections',
    ok: 'No inefficient connections',
  },
];

export default function NetworkValidationSection({
  nodes,
  edges,
  limits,
  onFocusNodes,
}: NetworkValidationSectionProps) {
  const issues = useMemo(
    () => validateNetwork(nodes, edges, limits),
    [nodes, edges, limits]
  );
  const hasNetwork = nodes.some(
    (n) => n.type === 'source' || n.type === 'terminal'
  );
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;

  const badge =
    issues.length === 0
      ? { cls: 'bg-emerald-100 text-emerald-700', text: '✓ All clear' }
      : errors > 0
        ? {
            cls: 'bg-red-100 text-red-700',
            text: `${errors} error${errors > 1 ? 's' : ''}${warnings ? ` · ${warnings} warning${warnings > 1 ? 's' : ''}` : ''}`,
          }
        : {
            cls: 'bg-amber-100 text-amber-700',
            text: `${warnings} warning${warnings > 1 ? 's' : ''}`,
          };

  return (
    <section>
      <SectionHeader
        title='Network Check'
        action={
          hasNetwork ? (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge.cls}`}
            >
              {badge.text}
            </span>
          ) : undefined
        }
      />

      <div className='divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-700 dark:bg-zinc-900/50'>
        {!hasNetwork ? (
          <p className='p-4 text-xs text-zinc-500 dark:text-zinc-400'>
            Add markers to check the network.
          </p>
        ) : (
          CATEGORIES.map(({ key, label, ok }) => {
            const list = issues.filter((i) => i.category === key);
            return (
              <div key={key} className='p-3'>
                <div className='flex items-center justify-between'>
                  <h3 className='text-xs font-bold tracking-wide text-zinc-700 uppercase dark:text-zinc-200'>
                    {label}
                  </h3>
                  <span
                    className={`text-xs font-semibold ${list.length ? 'text-amber-600' : 'text-emerald-600'}`}
                  >
                    {list.length ? list.length : '✓'}
                  </span>
                </div>
                {key === 'inefficient' && (
                  <p className='mt-0.5 text-[10px] text-zinc-400 italic'>
                    Note: the app allows a tolerance of under 0.1 m on length
                    limits.
                  </p>
                )}
                {list.length === 0 ? (
                  <p className='mt-1 text-xs text-zinc-500 dark:text-zinc-400'>
                    {ok}
                  </p>
                ) : (
                  <ul className='mt-2 space-y-1.5'>
                    {list.map((issue: NetworkIssue) => (
                      <li key={issue.id}>
                        <button
                          type='button'
                          onClick={() => onFocusNodes(issue.nodeIndices)}
                          disabled={issue.nodeIndices.length === 0}
                          className={`w-full rounded-lg border-l-4 px-3 py-2 text-left transition-colors hover:bg-zinc-50 disabled:cursor-default dark:hover:bg-zinc-800 ${
                            issue.severity === 'error'
                              ? 'border-red-500 bg-red-50/60 dark:bg-red-900/10'
                              : 'border-amber-400 bg-amber-50/60 dark:bg-amber-900/10'
                          }`}
                        >
                          <p className='text-xs font-semibold text-zinc-800 dark:text-zinc-100'>
                            {issue.title}
                          </p>
                          <p className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                            {issue.detail}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
