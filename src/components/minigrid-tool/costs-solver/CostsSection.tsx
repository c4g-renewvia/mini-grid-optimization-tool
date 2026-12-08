'use client';

import React from 'react';
import CostParameters from './CostParameters';
import SectionHeader from '../SectionHeader';

interface CostsSectionProps {
  // Constraint props

  lowVoltagePoleToPoleMaxLength: number;
  lowVoltagePoleToTerminalMaxLength: number;
  lowVoltagePoleToTerminalMinLength: number;
  highVoltagePoleToPoleLengthConstraint: number;
  highVoltagePoleToTerminalMaxLength: number;
  highVoltagePoleToTerminalMinLength: number;

  onLowVoltagePoleToPoleChange: (value: number) => void;
  onLowVoltagePoleToTerminalChange: (value: number) => void;
  onLowVoltagePoleToTerminalMinimumChange: (value: number) => void;
  onHighVoltagePoleToPoleChange: (value: number) => void;
  onHighVoltagePoleToTerminalChange: (value: number) => void;
  onHighVoltagePoleToTerminalMinimumChange: (value: number) => void;
}

export default function CostsSection({
  lowVoltagePoleToPoleMaxLength,
  lowVoltagePoleToTerminalMaxLength,
  lowVoltagePoleToTerminalMinLength,
  highVoltagePoleToPoleLengthConstraint,
  highVoltagePoleToTerminalMaxLength,
  highVoltagePoleToTerminalMinLength,
  onLowVoltagePoleToPoleChange,
  onLowVoltagePoleToTerminalChange,
  onLowVoltagePoleToTerminalMinimumChange,
  onHighVoltagePoleToPoleChange,
  onHighVoltagePoleToTerminalChange,
  onHighVoltagePoleToTerminalMinimumChange,
}: CostsSectionProps) {
  return (
    <section>
      <SectionHeader
        step={2}
        title='Constraints'
        subtitle='Edge length limits used by the solver'
      />

      <CostParameters
        lowVoltagePoleToPoleMaxLength={lowVoltagePoleToPoleMaxLength}
        lowVoltagePoleToTerminalMaxLength={lowVoltagePoleToTerminalMaxLength}
        lowVoltagePoleToTerminalMinLength={lowVoltagePoleToTerminalMinLength}
        highVoltagePoleToPoleLengthConstraint={
          highVoltagePoleToPoleLengthConstraint
        }
        highVoltagePoleToTerminalMaxLength={highVoltagePoleToTerminalMaxLength}
        highVoltagePoleToTerminalMinLength={highVoltagePoleToTerminalMinLength}
        onLowVoltagePoleToPoleChange={onLowVoltagePoleToPoleChange}
        onLowVoltagePoleToTerminalChange={onLowVoltagePoleToTerminalChange}
        onLowVoltagePoleToTerminalMinimumChange={
          onLowVoltagePoleToTerminalMinimumChange
        }
        onHighVoltagePoleToPoleChange={onHighVoltagePoleToPoleChange}
        onHighVoltagePoleToTerminalChange={onHighVoltagePoleToTerminalChange}
        onHighVoltagePoleToTerminalMinimumChange={
          onHighVoltagePoleToTerminalMinimumChange
        }
      />
    </section>
  );
}
