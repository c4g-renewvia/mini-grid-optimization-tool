'use client';

import { useMemo, useState } from 'react';

import { toLengthConstraints } from '@/lib/minigrid/solverResponse';
import type { LengthConstraints } from '@/types/minigrid';

/** Pole-to-pole / pole-to-terminal length limits for each voltage level. */
export function useLengthLimits() {
  const [
    lowVoltagePoleToPoleMaxLength,
    setLowVoltagePoleToPoleLengthConstraint,
  ] = useState(30);
  const [
    lowVoltagePoleToTerminalMaxLength,
    setLowVoltagePoleToTerminalLengthConstraint,
  ] = useState(20);
  const [
    lowVoltagePoleToTerminalMinLength,
    setLowVoltagePoleToTerminalMinimumLength,
  ] = useState(2);
  const [
    highVoltagePoleToPoleLengthConstraint,
    setHighVoltagePoleToPoleLengthConstraint,
  ] = useState(0);
  const [
    highVoltagePoleToTerminalMaxLength,
    setHighVoltagePoleToTerminalLengthConstraint,
  ] = useState(0);
  const [
    highVoltagePoleToTerminalMinLength,
    setHighVoltagePoleToTerminalMinimumLength,
  ] = useState(0);

  const values = {
    lowVoltagePoleToPoleMaxLength,
    lowVoltagePoleToTerminalMaxLength,
    lowVoltagePoleToTerminalMinLength,
    highVoltagePoleToPoleLengthConstraint,
    highVoltagePoleToTerminalMaxLength,
    highVoltagePoleToTerminalMinLength,
  };

  const lengthConstraints = toLengthConstraints(values);

  const validationLimits = useMemo(
    () => ({
      poleToPoleMax: lowVoltagePoleToPoleMaxLength,
      poleToTerminalMax: lowVoltagePoleToTerminalMaxLength,
      poleToTerminalMin: lowVoltagePoleToTerminalMinLength,
    }),
    [
      lowVoltagePoleToPoleMaxLength,
      lowVoltagePoleToTerminalMaxLength,
      lowVoltagePoleToTerminalMinLength,
    ]
  );

  const applyConstraints = (c: LengthConstraints) => {
    setLowVoltagePoleToPoleLengthConstraint(c.low.poleToPoleMaxLength);
    setLowVoltagePoleToTerminalLengthConstraint(c.low.poleToTerminalMaxLength);
    setLowVoltagePoleToTerminalMinimumLength(c.low.poleToTerminalMinLength);
    setHighVoltagePoleToPoleLengthConstraint(c.high.poleToPoleMaxLength);
    setHighVoltagePoleToTerminalLengthConstraint(
      c.high.poleToTerminalMaxLength
    );
    setHighVoltagePoleToTerminalMinimumLength(c.high.poleToTerminalMinLength);
  };

  return {
    ...values,
    applyConstraints,
    setLowVoltagePoleToPoleLengthConstraint,
    setLowVoltagePoleToTerminalLengthConstraint,
    setLowVoltagePoleToTerminalMinimumLength,
    setHighVoltagePoleToPoleLengthConstraint,
    setHighVoltagePoleToTerminalLengthConstraint,
    setHighVoltagePoleToTerminalMinimumLength,
    lengthConstraints,
    validationLimits,
  };
}
