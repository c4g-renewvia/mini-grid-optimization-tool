'use client';

import { useCallback, useEffect } from 'react';

import { useLatestRef } from '@/hooks/useLatestRef';
import { safeGetItem, safeSetItem } from '@/lib/safeStorage';
import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';

const STORAGE_KEY = 'minigrid-tour-completed-v1';

const steps: DriveStep[] = [
  {
    popover: {
      title: 'Welcome to the Mini-Grid Optimization Tool',
      description:
        'This 1-minute tour shows how to design a low-cost mini-grid. You can replay it anytime with the ? button.',
    },
  },
  {
    element: '[data-tour="define-markers"]',
    popover: {
      title: '1. Define Markers',
      description:
        'Click the map to place terminals (homes/buildings) and poles, or upload a CSV/KML file. No data yet? Use "Generate" to create a sample.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="costs"]',
    popover: {
      title: '2. Set Constraints',
      description:
        'Set the maximum and minimum wire lengths allowed between poles and terminals.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="solver"]',
    popover: {
      title: '3. Run the Solver',
      description:
        'Pick a solver and click Run. Not sure which? Click "Compare solvers" for a plain-language guide. It places poles and connects everything at the lowest cost.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="export"]',
    popover: {
      title: '4. Review Costs',
      description:
        'Compare the solver cost to your own edits as you drag markers and adjust the layout.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="network-check"]',
    popover: {
      title: '5. Network Check',
      description:
        'Automatically checks your grid for disconnected terminals, unnecessary loops and inefficient connections. Click an issue to jump to it on the map.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="export-options"]',
    popover: {
      title: '6. Export',
      description:
        'Download your design as an Excel workbook (costs and pole/wire schedules) or a KML file to open in Google Earth or other GIS programs.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="saved"]',
    popover: {
      title: '7. Save Your Work',
      description: 'Sign in to save mini-grids and reload them later.',
      side: 'right',
    },
  },
  {
    element: '[data-tour="map-controls"]',
    popover: {
      title: 'Map Tools',
      description:
        'Undo/redo (also Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z), locally optimize, reconnect, restore the solver result, or clear the map. Drag any marker to fine-tune the layout.',
      side: 'left',
    },
  },
  {
    element: '[data-tour="account"]',
    popover: {
      title: 'Sign in & add your Google Maps API key',
      description:
        'Sign in to save mini-grids and to add your own Google Maps API key (user menu → "Google Maps API Key"). The map still works without one, but shows a "For development purposes only" watermark.',
      side: 'bottom',
    },
  },
  {
    element: '[data-tour="help"]',
    popover: {
      title: 'Need help later?',
      description:
        'Click here to replay this tour, read the quick guide, or load example data.',
      side: 'bottom',
    },
  },
];

export function useOnboardingTour(
  openSidebar: () => void,
  onComplete?: () => void
) {
  const openSidebarRef = useLatestRef(openSidebar);
  const onCompleteRef = useLatestRef(onComplete);

  const startTour = useCallback(() => {
    openSidebarRef.current();
    // Wait for the sidebar open transition so targets are positioned correctly.
    setTimeout(() => {
      const tour = driver({
        showProgress: true,
        popoverClass: 'minigrid-tour',
        progressText: '{{current}} of {{total}}',
        stagePadding: 8,
        stageRadius: 10,
        allowClose: true,
        overlayOpacity: 0.6,
        nextBtnText: 'Next',
        prevBtnText: 'Back',
        doneBtnText: 'Done',
        steps: steps.filter(
          (s) => !s.element || document.querySelector(s.element as string)
        ),
        onDestroyStarted: () => {
          const finished = tour.isLastStep();
          tour.destroy();
          if (finished) onCompleteRef.current?.();
        },
        onDestroyed: () => {
          safeSetItem(STORAGE_KEY, '1');
        },
      });
      tour.drive();
    }, 350);
  }, [openSidebarRef, onCompleteRef]);

  // Auto-start once for first-time visitors.
  useEffect(() => {
    // If storage is unavailable, treat the tour as seen rather than nagging every visit.
    if (safeGetItem(STORAGE_KEY, '1') === '1') return;
    const t = setTimeout(startTour, 800);
    return () => clearTimeout(t);
  }, [startTour]);

  return { startTour };
}
