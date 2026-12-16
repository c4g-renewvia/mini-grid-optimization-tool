import { useEffect, useRef } from 'react';

/** Always-current value for callbacks that are memoized and would go stale. */
export function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
