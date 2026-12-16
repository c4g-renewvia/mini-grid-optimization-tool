'use client';

import { useCallback, useEffect, useState } from 'react';

const MIN_WIDTH = 360;
const DEFAULT_WIDTH = 500;

export function useResizableSidebar() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Starts at a fixed width, then is sized to a third of the screen on mount
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    // Window size is only known after mount (avoids an SSR hydration mismatch)
    if (window.innerWidth >= 768) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSidebarWidth(Math.max(420, Math.round(window.innerWidth / 3)));
    }
  }, []);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const onMouseMove = (e: MouseEvent) => {
      if (e.clientX >= MIN_WIDTH && e.clientX <= window.innerWidth * 0.75) {
        setSidebarWidth(e.clientX);
      }
    };
    const onMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = '';
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizing]);

  return { sidebarOpen, setSidebarOpen, sidebarWidth, startResize };
}
