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
                  ? 'bg-[#007AFF] border-[#007AFF] text-white dark:bg-[#0A84FF] dark:border-[#0A84FF] dark:text-white shadow-sm'
                  : 'bg-white/60 border-black/10 hover:border-black/20 dark:bg-white/[0.04] dark:border-white/[0.08] dark:hover:border-white/20'
              }`}
            >
              <span
                className={`text-xs font-bold leading-tight ${
                  isSelected
                    ? 'text-white'
                    : 'text-[#111113] dark:text-[#F5F5F7]'
                }`}
              >
                {meta.name}
              </span>
              <span
                className={`inline-block text-[10px] font-mono font-semibold mt-1 px-1.5 py-0.5 rounded ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-black/[0.06] text-[#575860] dark:bg-white/[0.08] dark:text-[#9898A2]'
                }`}
              >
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
