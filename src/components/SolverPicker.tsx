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
    <div className="space-y-2">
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
              className={`flex flex-col items-start px-2.5 py-2 rounded-xl border text-left transition cursor-pointer last:col-span-2 sm:last:col-span-1 ${
                isSelected
                  ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/25 dark:bg-sky-500/15 dark:border-sky-400'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-400 dark:bg-slate-950/70 dark:border-slate-800 dark:hover:border-slate-600'
              }`}
            >
              <span
                className={`text-xs font-bold leading-tight ${
                  isSelected
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {meta.name}
              </span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {meta.badge}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug px-0.5">
        {activeMeta.desc}
      </p>
    </div>
  );
};
