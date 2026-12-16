import '@/test/setupDom';

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, renderHook } from '@testing-library/react';

import { useLengthLimits } from './useLengthLimits';

afterEach(cleanup);

it('applyConstraints loads every limit from saved constraints', () => {
  const { result } = renderHook(() => useLengthLimits());
  const limits = (n: number) => ({
    poleToPoleMaxLength: n,
    poleToTerminalMaxLength: n + 1,
    poleToTerminalMinLength: n + 2,
  });
  act(() =>
    result.current.applyConstraints({ low: limits(10), high: limits(100) })
  );
  assert.deepEqual(result.current.lengthConstraints, {
    low: limits(10),
    high: limits(100),
  });
});
