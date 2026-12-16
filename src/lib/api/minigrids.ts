import type { MiniGridRun } from '@/types/minigrid';
import { apiRequest } from './client';

export type SaveRunPayload = Omit<MiniGridRun, 'id' | 'createdAt'>;

export const listMiniGrids = () =>
  apiRequest<MiniGridRun[]>('/api/minigrids', {
    fallbackError: 'Failed to load saved mini-grids',
  });

export const createMiniGrid = (payload: SaveRunPayload) =>
  apiRequest<unknown>('/api/minigrids', {
    method: 'POST',
    body: payload,
    fallbackError: 'Failed to save mini-grid',
  });

export const deleteMiniGrid = (id: string) =>
  apiRequest<unknown>(`/api/minigrids/${id}`, {
    method: 'DELETE',
    fallbackError: 'Failed to delete',
  });
