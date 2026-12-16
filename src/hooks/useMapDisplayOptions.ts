'use client';

import { useState } from 'react';

/** Toggles for how the map behaves and what it labels. */
export function useMapDisplayOptions() {
  const [allowDragTerminals, setAllowDragTerminals] = useState(true);
  const [insertPolesOnDrag, setInsertPolesOnDrag] = useState(true);
  const [showEdgeLengths, setShowEdgeLengths] = useState(true);
  const [showMarkerLabels, setShowMarkerLabels] = useState(true);

  return {
    allowDragTerminals,
    setAllowDragTerminals,
    insertPolesOnDrag,
    setInsertPolesOnDrag,
    showEdgeLengths,
    setShowEdgeLengths,
    showMarkerLabels,
    setShowMarkerLabels,
  };
}
