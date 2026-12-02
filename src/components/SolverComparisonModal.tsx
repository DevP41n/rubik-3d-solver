import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { applyMoves, createSolvedCube, generateScramble, isSolvedCube } from '../core/cubeModel';
import { BenchmarkRow, benchmarkAllFiveSolvers } from '../core/solverBenchmark';
import { UI_TEXT } from '../i18n/translations';
import { useCubeStore } from '../store/useCubeStore';
import { BarChart3, Crown, Loader2, Play, Shuffle, X } from 'lucide-react';

interface SolverComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SolverComparisonModal: React.FC<SolverComparisonModalProps> = ({ isOpen, onClose }) => {
  const language = useCubeStore((s) => s.language);
  const cubeState = useCubeStore((s) => s.cubeState);
  const solutionStartState = useCubeStore((s) => s.solutionStartState);
  const applyBenchmarkSolution = useCubeStore((s) => s.applyBenchmarkSolution);

  const [rows, setRows] = useState<BenchmarkRow[] | null>(null);
  const [testedSnapshot, setTestedSnapshot] = useState<typeof cubeState | null>(null);
  const [running, setRunning] = useState(false);

  const t = UI_TEXT[language].benchmark;
  const solversMeta = UI_TEXT[language].solvers;

  const targetState = solutionStartState ?? cubeState;
  const targetIsSolved = isSolvedCube(targetState);

  const executeBenchmark = useCallback(async (stateToTest: typeof cubeState) => {
    setRunning(true);
    try {
      const result = await benchmarkAllFiveSolvers(stateToTest);
      setTestedSnapshot(stateToTest.slice());
      setRows(result);
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const st = useCubeStore.getState();
    const candidate = st.solutionStartState ?? st.cubeState;
    if (!isSolvedCube(candidate) && st.validation.valid) {
      void executeBenchmark(candidate);
    } else {
      setRows(null);
      setTestedSnapshot(null);
    }
  }, [isOpen, executeBenchmark]);

  const { minMoveCount, maxMoveCount } = useMemo(() => {
    if (!rows) return { minMoveCount: Infinity, maxMoveCount: 1 };
    const counts = rows.filter((r) => r.status === 'done' && r.moveCount > 0).map((r) => r.moveCount);
    if (counts.length === 0) return { minMoveCount: Infinity, maxMoveCount: 1 };
    return { minMoveCount: Math.min(...counts), maxMoveCount: Math.max(...counts) };
  }, [rows]);

  if (!isOpen) return null;

  const handleScrambleAndCompare = () => {
    const scrambled = applyMoves(createSolvedCube(), generateScramble(20));
    void executeBenchmark(scrambled);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 dark:bg-slate-950/80 backdrop-blur-sm p-2.5 sm:p-6"
      role="dialog"
      aria-modal="true"
      data-testid="benchmark-modal"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start gap-2.5">
            <BarChart3 className="w-5 h-5 text-sky-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                {t.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {targetIsSolved && !rows && !running ? (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3 py-2 flex-1">
                {t.solvedNote}
              </p>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {running ? t.running : ''}
              </div>
            )}

            <button
              type="button"
              disabled={running}
              onClick={handleScrambleAndCompare}
              data-testid="benchmark-scramble-run-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 shadow transition cursor-pointer shrink-0"
            >
              {running ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Shuffle className="w-3.5 h-3.5" />
              )}
              {t.rerunScramble}
            </button>
          </div>

          {running && !rows && (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
              <span>{t.running}</span>
            </div>
          )}

          {rows && (
            <div className="space-y-2.5">
              {rows.map((row) => {
                const meta = solversMeta[row.algorithm];
                const isShortest = row.status === 'done' && row.moveCount === minMoveCount;
                const widthPct =
                  row.status === 'done' && maxMoveCount > 0
                    ? Math.max(12, Math.round((row.moveCount / maxMoveCount) * 100))
                    : 0;

                return (
                  <div
                    key={row.algorithm}
                    data-testid={`benchmark-row-${row.algorithm}`}
                    className={`rounded-xl border p-3 transition ${
                      isShortest
                        ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-500/40'
                        : 'bg-slate-50 border-slate-200 dark:bg-slate-950/60 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {meta.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {meta.badge}
                        </span>
                        {isShortest && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white">
                            <Crown className="w-3 h-3" />
                            {t.shortestBadge}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="text-sm font-black font-mono text-sky-600 dark:text-sky-400">
                            {row.status === 'done' ? `${row.moveCount} ${t.movesUnit}` : 'ERR'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">
                            {row.durationMs}ms
                          </span>
                        </div>

                        {row.status === 'done' && row.moves.length > 0 && testedSnapshot && (
                          <button
                            type="button"
                            data-testid={`benchmark-play-${row.algorithm}`}
                            onClick={() => {
                              applyBenchmarkSolution(
                                row.algorithm,
                                testedSnapshot,
                                row.moves,
                                row.stages,
                                row.durationMs,
                              );
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 transition cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            {t.playSolution}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Visual move count bar */}
                    {row.status === 'done' && (
                      <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isShortest
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                              : 'bg-gradient-to-r from-sky-500 to-indigo-500'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    )}

                    {/* Stage breakdown if present */}
                    {row.stages && row.stages.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {row.stages.map((st) => (
                          <span
                            key={st.id}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          >
                            {(language === 'en' ? st.titleEn : st.titleVi).replace(/^\d+\.\s*/, '')} ({st.moves.length})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
