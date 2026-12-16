'use client';

import { useCallback, useState } from 'react';

const randomBetween = (min: number, spread: number) =>
  Math.round((min + Math.random() * spread) * 100) / 100;

/** Per-unit prices used to cost a layout. */
export function useUnitCosts() {
  const [poleCost, setPoleCost] = useState(1000);
  const [lowVoltageCost, setLowVoltageCost] = useState(20);
  const [highVoltageCost, setHighVoltageCost] = useState(0);

  const generateRandomCosts = useCallback(() => {
    setPoleCost(randomBetween(100, 200)); // $100-300
    setLowVoltageCost(randomBetween(1.5, 3)); // $1.50-4.50/m
    setHighVoltageCost(randomBetween(3, 4)); // $3-7/m
  }, []);

  return {
    poleCost,
    setPoleCost,
    lowVoltageCost,
    setLowVoltageCost,
    highVoltageCost,
    setHighVoltageCost,
    generateRandomCosts,
  };
}
