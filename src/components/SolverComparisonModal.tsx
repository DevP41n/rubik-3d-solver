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
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 dark:bg-black/75 backdrop-blur-sm p-2.5 sm:p-6"
      role="dialog"
      aria-modal="true"
      data-testid="benchmark-modal"
    >
      <div className="w-full max-w-2xl studio-card overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start gap-2.5">
            <BarChart3 className="w-5 h-5 text-[#0066FF] dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                {t.title}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{t.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="p-2 rounded-lg bg-[var(--studio-subtle)] hover:bg-zinc-200/70 border border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:hover:bg-zinc-800 dark:text-zinc-300 btn-tactile cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {targetIsSolved && !rows && !running ? (
              <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-500/[0.08] border border-amber-500/30 rounded-lg px-3 py-2 flex-1">
                {t.solvedNote}
              </p>
            ) : (
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {running ? t.running : ''}
              </div>
            )}

            <button
              type="button"
              disabled={running}
              onClick={handleScrambleAndCompare}
              data-testid="benchmark-scramble-run-btn"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0066FF] hover:bg-[#1D74FF] disabled:opacity-50 text-white btn-tactile cursor-pointer shrink-0"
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
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-zinc-500 dark:text-zinc-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#0066FF] dark:text-blue-400" />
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
                    className={`rounded-lg border p-3 transition ${
                      isShortest
                        ? 'bg-emerald-500/[0.06] border-emerald-500/40 dark:bg-emerald-500/[0.08] dark:border-emerald-500/35'
                        : 'studio-inset'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {meta.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-zinc-200/70 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {meta.badge}
                        </span>
                        {isShortest && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-600 text-white">
                            <Crown className="w-3 h-3" />
                            {t.shortestBadge}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="text-sm font-black font-mono tabular-nums text-[#0066FF] dark:text-blue-400">
                            {row.status === 'done' ? `${row.moveCount} ${t.movesUnit}` : 'ERR'}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 ml-2">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0066FF] hover:bg-[#1D74FF] text-white btn-tactile cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            {t.playSolution}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Visual move count bar */}
                    {row.status === 'done' && (
                      <div className="mt-2 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isShortest ? 'bg-emerald-500' : 'bg-[#0066FF]'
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
                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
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
