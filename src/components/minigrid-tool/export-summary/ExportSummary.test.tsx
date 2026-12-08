import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ExportAndSummarySection from './ExportAndSummarySection';
import type { MiniGridNode } from '@/types/minigrid';

test('renders the unified cost summary card without NaN for empty layouts', () => {
  const noop = () => {};
  const render = (types: MiniGridNode['type'][]) =>
    renderToStaticMarkup(
      <ExportAndSummarySection
        costBreakdown={{
          lowVoltageMeters: 0,
          highVoltageMeters: 0,
          totalMeters: 0,
          lowWireCost: 0,
          highWireCost: 0,
          wireCost: 0,
          poleCount: 0,
          poleCost: 0,
          pointCount: types.length,
          grandTotal: 0,
          solverTerminalCount: 2,
        }}
        solverOriginalCost={0}
        poleCost={0}
        lowVoltageCost={0}
        highVoltageCost={0}
        onPoleCostChange={noop}
        onLowVoltageCostChange={noop}
        onHighVoltageCostChange={noop}
        onRandomCosts={noop}
        miniGridNodes={types.map((type, index) => ({
          type,
          index,
          name: String(index),
          lat: 0,
          lng: 0,
        }))}
        solverElapsedSeconds={125}
        allowDragTerminals={false}
        onAllowDragTerminalsChange={noop}
        insertPolesOnDrag={false}
        onInsertPolesOnDragChange={noop}
        showEdgeLengths={false}
        onShowEdgeLengthsChange={noop}
        showMarkerLabels
        onShowMarkerLabelsChange={noop}
        onDownloadKml={noop}
        onDownloadExcel={noop}
        computingMiniGrid={false}
      />
    );

  for (const types of [
    ['source', 'terminal', 'pole', 'info', 'pme'],
    ['source', 'terminal', 'terminal', 'terminal'],
    [],
  ] satisfies MiniGridNode['type'][][]) {
    const html = render(types);
    assert.match(html, /Cost Summary/);
    assert.match(html, /Solver baseline/);
    assert.match(html, /Your layout/);
    assert.match(html, /Solver time:(<!-- -->)? ?(<!-- -->)?02:05/);
    assert.match(html, /Cost \/ connection/);
    assert.match(html, /Cost \/ km/);
    // zero-cost layouts must not divide by zero
    assert.doesNotMatch(html, /NaN|Infinity/);
  }
});
