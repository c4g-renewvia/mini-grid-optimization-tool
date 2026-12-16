import '@/test/setupDom';

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, renderHook } from '@testing-library/react';

import { useAddPoint } from './useAddPoint';
import { useMiniGridGraph } from './useMiniGridGraph';

afterEach(cleanup);

function setup() {
  const saved: unknown[] = [];
  return {
    saved,
    ...renderHook(() => {
      const graph = useMiniGridGraph();
      const addPoint = useAddPoint({
        map: null,
        graph,
        poleCost: 100,
        saveState: (state) => saved.push(state),
      });
      return { graph, addPoint };
    }),
  };
}

describe('useAddPoint', () => {
  it('defaults the first point to a source, then to terminals', () => {
    const { result } = setup();
    act(() => result.current.addPoint.openForLocation(2, 2, ''));
    assert.equal(result.current.addPoint.newPointDetails.type, 'source');
    assert.equal(result.current.addPoint.newPointDetails.name, 'Source 01');

    act(() => result.current.addPoint.confirmNewPoint());
    act(() => result.current.addPoint.openForLocation(3, 3, ''));
    assert.equal(result.current.addPoint.newPointDetails.type, 'terminal');
    assert.equal(result.current.addPoint.newPointDetails.name, 'Terminal 01');
  });

  it('refuses a second source', () => {
    const { result } = setup();
    act(() => result.current.addPoint.openForLocation(2, 2, ''));
    act(() => result.current.addPoint.confirmNewPoint());
    act(() => result.current.addPoint.openForLocation(3, 3, ''));
    act(() =>
      result.current.addPoint.setNewPointDetails({
        name: 'Extra',
        type: 'source',
      })
    );
    act(() => result.current.addPoint.confirmNewPoint());

    const sources = result.current.graph.miniGridNodes.filter(
      (n) => n.type === 'source'
    );
    assert.equal(sources.length, 1);
  });
});
