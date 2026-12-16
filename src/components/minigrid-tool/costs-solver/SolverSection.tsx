'use client';

import SolverConfiguration from './SolverConfiguration';
import SectionHeader from '../SectionHeader';
import type {
  MiniGridNode,
  ParamValue,
  ParamValues,
  Solvers,
} from '@/types/minigrid';

interface SolverSectionProps {
  // All SolverConfiguration props
  solvers: Solvers[];
  selectedSolverName: string;
  onSolverChange: (name: string) => void;
  paramValues: ParamValues;
  onParamChange: (paramName: string, value: ParamValue) => void;
  useExistingPoles: boolean;
  onUseExistingPolesChange: (value: boolean) => void;
  poleCount: number;
  onRunSolver: () => void;
  computing: boolean;
  calcError: string | null;
  miniGridNodes: MiniGridNode[];
  solverElapsedSeconds: number | null;
}

export default function SolverSection({
  solvers,
  selectedSolverName,
  onSolverChange,
  paramValues,
  onParamChange,
  useExistingPoles,
  onUseExistingPolesChange,
  poleCount,
  onRunSolver,
  computing,
  calcError,
  miniGridNodes,
  solverElapsedSeconds,
}: SolverSectionProps) {
  return (
    <section>
      <SectionHeader step={3} title='Run Solver' />

      <SolverConfiguration
        solvers={solvers}
        selectedSolverName={selectedSolverName}
        onSolverChange={onSolverChange}
        paramValues={paramValues}
        onParamChange={onParamChange}
        useExistingPoles={useExistingPoles}
        onUseExistingPolesChange={onUseExistingPolesChange}
        poleCount={poleCount}
        onRunSolver={onRunSolver}
        computing={computing}
        calcError={calcError}
        miniGridNodes={miniGridNodes}
        solverElapsedSeconds={solverElapsedSeconds}
      />
    </section>
  );
}
