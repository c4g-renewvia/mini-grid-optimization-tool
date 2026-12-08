const round1 = (m: number) => Math.round(m * 10) / 10;

interface LiveCostInput {
  poleCount: number;
  lowMeters: number;
  highMeters: number;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
}

// Meters are rounded to 1 decimal so totals match the displayed quantities.
export const computeLiveTotal = ({
  poleCount,
  lowMeters,
  highMeters,
  poleCost,
  lowVoltageCost,
  highVoltageCost,
}: LiveCostInput) =>
  poleCount * poleCost +
  round1(lowMeters) * lowVoltageCost +
  round1(highMeters) * highVoltageCost;
