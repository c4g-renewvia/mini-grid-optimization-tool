import '@/test/setupDom';

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, renderHook } from '@testing-library/react';

import { createEmptyCostBreakdown } from '@/lib/minigrid/costBreakdown';
import { useMiniGridHistory, type HistoryState } from './useMiniGridHistory';

afterEach(cleanup);

const state = (cost: number): HistoryState => ({
  miniGridNodes: [],
  miniGridEdges: [],
  costBreakdown: createEmptyCostBreakdown(),
  solverOriginalCost: cost,
});

describe('useMiniGridHistory', () => {
  it('starts with nothing to undo or redo', () => {
    const { result } = renderHook(() => useMiniGridHistory(state(0)));
    assert.equal(result.current.canUndo, false);
    assert.equal(result.current.canRedo, false);
    assert.equal(result.current.undo(), null);
  });

  it('undoes and redoes saved states', () => {
    const { result } = renderHook(() => useMiniGridHistory(state(0)));
    act(() => result.current.saveState(state(1)));
    act(() => result.current.saveState(state(2)));
    assert.equal(result.current.canUndo, true);

    let undone: HistoryState | null = null;
    act(() => {
      undone = result.current.undo();
    });
    assert.equal(undone!.solverOriginalCost, 1);
    assert.equal(result.current.canRedo, true);

    let redone: HistoryState | null = null;
    act(() => {
      redone = result.current.redo();
    });
    assert.equal(redone!.solverOriginalCost, 2);
  });

  it('drops the redo stack when a new action follows an undo', () => {
    const { result } = renderHook(() => useMiniGridHistory(state(0)));
    act(() => result.current.saveState(state(1)));
    act(() => {
      result.current.undo();
    });
    act(() => result.current.saveState(state(9)));
    assert.equal(result.current.canRedo, false);
  });

  it('keeps at most maxHistory entries', () => {
    const { result } = renderHook(() => useMiniGridHistory(state(0), 3));
    for (let i = 1; i <= 6; i++) {
      act(() => result.current.saveState(state(i)));
    }
    let steps = 0;
    while (result.current.canUndo) {
      act(() => {
        result.current.undo();
      });
      steps++;
    }
    assert.equal(steps, 2);
  });

  it('stores deep copies so later mutation cannot corrupt history', () => {
    const { result } = renderHook(() => useMiniGridHistory(state(0)));
    const s = state(1);
    act(() => result.current.saveState(s));
    s.solverOriginalCost = 999;
    act(() => {
      result.current.undo();
    });
    let redone: HistoryState | null = null;
    act(() => {
      redone = result.current.redo();
    });
    assert.equal(redone!.solverOriginalCost, 1);
  });
});
