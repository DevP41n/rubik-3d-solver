import React from 'react';
import { UI_TEXT } from '../i18n/translations';
import { SolverAlgorithm, useCubeStore } from '../store/useCubeStore';

const SOLVER_ORDER: readonly SolverAlgorithm[] = ['kociemba', 'cfop', 'roux', 'zz', 'lbl'];

interface SolverPickerProps {
  onSelect?: (alg: SolverAlgorithm) => void;
}

export const SolverPicker: React.FC<SolverPickerProps> = ({ onSelect }) => {
  const language = useCubeStore((s) => s.language);
  const solverAlgorithm = useCubeStore((s) => s.solverAlgorithm);
  const setSolverAlgorithm = useCubeStore((s) => s.setSolverAlgorithm);

  const solversText = UI_TEXT[language].solvers;
  const activeMeta = solversText[solverAlgorithm];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {SOLVER_ORDER.map((id) => {
          const meta = solversText[id];
          const isSelected = solverAlgorithm === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSolverAlgorithm(id);
                onSelect?.(id);
              }}
              className={`btn-tactile flex flex-col items-start px-3 py-2 rounded-lg border text-left cursor-pointer last:col-span-2 sm:last:col-span-1 ${
                isSelected
                  ? 'bg-[#0066FF]/8 border-[#0066FF] dark:bg-blue-500/12 dark:border-blue-500'
                  : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:border-zinc-800 dark:hover:border-zinc-700'
              }`}
            >
              <span
                className={`text-xs font-bold leading-tight ${
                  isSelected
                    ? 'text-[#0066FF] dark:text-blue-400'
                    : 'text-zinc-900 dark:text-zinc-100'
                }`}
              >
                {meta.name}
              </span>
              <span className="text-[11px] font-mono font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                {meta.badge}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed px-0.5">
        {activeMeta.desc}
      </p>
    </div>
  );
};
