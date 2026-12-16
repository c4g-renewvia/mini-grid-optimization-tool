'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';

import { useToast } from '@/hooks/use-toast';
import { useDialogs } from '@/components/layout/dialogs-provider';
import {
  createMiniGrid,
  deleteMiniGrid,
  listMiniGrids,
  type SaveRunPayload,
} from '@/lib/api/minigrids';
import type { MiniGridRun } from '@/types/minigrid';
import { logger } from '@/lib/logger';

const MAX_SAVED_RUNS = 10;
const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : 'Unknown error';

export type { SaveRunPayload };

/** The signed-in user's saved mini-grids (list, save, delete). */
export function useSavedRuns() {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const { toast } = useToast();
  const { confirm, prompt } = useDialogs();
  const [savedRuns, setSavedRuns] = useState<MiniGridRun[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);

  const fetchRuns = useCallback(async () => {
    setSavedRuns(await listMiniGrids());
  }, []);

  useEffect(() => {
    if (!userId) return;

    const load = async () => {
      setLoadingSaved(true);
      try {
        await fetchRuns();
      } catch (err) {
        logger.error('Failed to load saved runs', err);
      } finally {
        setLoadingSaved(false);
      }
    };

    void load();
  }, [userId, fetchRuns]);

  const deleteRun = useCallback(
    async (runId: string, runName?: string) => {
      const ok = await confirm({
        title: 'Delete mini-grid?',
        description: `Are you sure you want to delete "${runName || 'this mini-grid'}"?`,
        confirmText: 'Delete',
        destructive: true,
      });
      if (!ok) return;

      try {
        await deleteMiniGrid(runId);
        setSavedRuns((prev) => prev.filter((r) => r.id !== runId));
        toast({ title: 'Mini-grid deleted' });
      } catch (err) {
        logger.error('Delete error:', err);
        toast({
          title: 'Failed to delete mini-grid',
          description: errorMessage(err),
          variant: 'destructive',
        });
      }
    },
    [confirm, toast]
  );

  /** Prompts for a name, saves, then refreshes the list. `build` receives the chosen name. */
  const saveRun = useCallback(
    async (hasData: boolean, build: (name: string) => SaveRunPayload) => {
      const warn = (title: string, description?: string) =>
        toast({ title, description, variant: 'destructive' });

      if (!userId) {
        warn('Please sign in to save your mini-grid.');
        return;
      }

      if (!hasData) {
        warn('No solver results to save yet.');
        return;
      }

      if (savedRuns.length >= MAX_SAVED_RUNS) {
        warn(
          `You have reached the maximum of ${MAX_SAVED_RUNS} saved mini-grids.`,
          'Delete one of your existing runs before saving a new one.'
        );
        return;
      }

      const entered = await prompt({
        title: 'Save mini-grid',
        description: 'Name for this mini-grid run (optional)',
        confirmText: 'Save',
      });
      if (entered === null) return;
      const name =
        entered.trim() || `MiniGrid ${new Date().toLocaleDateString()}`;

      try {
        await createMiniGrid(build(name));
        toast({ title: 'Mini-grid saved successfully!' });

        try {
          await fetchRuns();
        } catch (err) {
          logger.warn('Could not refresh saved runs after save', err);
        }
      } catch (err) {
        logger.error('Save error:', err);
        warn('Failed to save mini-grid', errorMessage(err));
      }
    },
    [userId, savedRuns.length, fetchRuns, prompt, toast]
  );

  return { savedRuns, loadingSaved, deleteRun, saveRun };
}
