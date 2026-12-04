import React, { Suspense, useState } from 'react';
import { getMoveDescription } from '../core/cubeModel';
import { UI_TEXT } from '../i18n/translations';
import { PlaybackSpeed, useCubeStore } from '../store/useCubeStore';
import { SolverPicker } from './SolverPicker';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

const SolverComparisonModal = React.lazy(() =>
  import('./SolverComparisonModal').then((m) => ({ default: m.SolverComparisonModal })),
);

const SPEEDS: readonly PlaybackSpeed[] = [0.1, 0.5, 1, 2];

export const PlaybackBar: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const solutionMoves = useCubeStore((s) => s.solutionMoves);
  const solutionStages = useCubeStore((s) => s.solutionStages);
  const playbackIndex = useCubeStore((s) => s.playbackIndex);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const playbackSpeed = useCubeStore((s) => s.playbackSpeed);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);
  const solveDurationMs = useCubeStore((s) => s.solveDurationMs);
  const solverAlgorithm = useCubeStore((s) => s.solverAlgorithm);
  const isSolving = useCubeStore((s) => s.isSolving);
  const validation = useCubeStore((s) => s.validation);
  const solveError = useCubeStore((s) => s.solveError);

  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const jumpToStep = useCubeStore((s) => s.jumpToStep);
  const setPlaybackSpeed = useCubeStore((s) => s.setPlaybackSpeed);
  const setMode = useCubeStore((s) => s.setMode);
  const solveCurrentCube = useCubeStore((s) => s.solveCurrentCube);
  const clearSolution = useCubeStore((s) => s.clearSolution);

  const [compareOpen, setCompareOpen] = useState(false);

  const t = UI_TEXT[language].playback;
  const benchmarkText = UI_TEXT[language].benchmark;
  const activeAlgName = UI_TEXT[language].solvers[solverAlgorithm].name;

  const totalSteps = solutionMoves.length;
  const isCompleted = totalSteps > 0 && playbackIndex >= totalSteps;
  const currentMove = playbackIndex < totalSteps ? solutionMoves[playbackIndex] : null;

  if (totalSteps === 0) {
    return (
      <>
        <div className="studio-card divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
          <div className="p-4 sm:p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                {t.emptyTitle}
              </h2>
              <button
                type="button"
                onClick={() => setMode('paint')}
                className="btn-tactile inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] hover:text-[#0052CC] dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {t.backToPaint}
              </button>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {solveDurationMs === 0 ? t.alreadySolvedDesc : t.readyToSolveDesc}
            </p>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.algorithm}
            </span>
            <SolverPicker />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={!validation.valid || isSolving}
                onClick={() => void solveCurrentCube()}
                className="btn-tactile btn-primary-studio inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#2997FF] text-white disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 cursor-pointer disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isSolving ? t.solving : t.findSolution}
              </button>

              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                data-testid="open-benchmark-btn"
                className="btn-tactile inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-lg text-sm font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-900 dark:bg-[#181B21] dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-[#0066FF] dark:text-blue-400" />
                {benchmarkText.buttonLabel}
              </button>
            </div>

            {!validation.valid && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{validation.issues[0]?.title}</p>
            )}
            {solveError && <p className="text-xs text-rose-600 dark:text-rose-400">{solveError}</p>}
          </div>
        </div>

        {compareOpen && (
          <Suspense fallback={null}>
            <SolverComparisonModal isOpen={compareOpen} onClose={() => setCompareOpen(false)} />
          </Suspense>
        )}
      </>
    );
  }

  let runningOffset = 0;
  const stageRanges = solutionStages?.map((stage) => {
    const start = runningOffset;
    const end = start + stage.moves.length;
    runningOffset = end;
    return { ...stage, start, end };
  });

  return (
    <div className="flex flex-col gap-3.5">
      {/* Unified Playback Workbench Card */}
      <div className="studio-card divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
        <div className="p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {t.solutionHeader(activeAlgName)}
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#0066FF]/10 text-[#0066FF] border border-[#0066FF]/25 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30 tabular-nums">
                {t.stepsCount(totalSteps)}
              </span>
              {solveDurationMs !== null && (
                <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {solveDurationMs}ms
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                data-testid="open-benchmark-btn"
                className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-900 dark:bg-[#181B21] dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#0066FF] dark:text-blue-400" />
                {benchmarkText.buttonLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  jumpToStep(0);
                  clearSolution();
                }}
                className="btn-tactile px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:text-zinc-300 cursor-pointer"
              >
                {t.reSolve}
              </button>
              <button
                type="button"
                onClick={() => setMode('paint')}
                className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:text-zinc-300 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {t.editColors}
              </button>
            </div>
          </div>

          {/* Active Step Instruction Box */}
          {isCompleted ? (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/35 dark:border-emerald-500/40 p-3 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  {t.completedTitle}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300/80">
                  {t.completedDesc(totalSteps)}
                </p>
              </div>
            </div>
          ) : (
            currentMove && (
              <div className="studio-inset p-3 flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-[#0066FF] text-white flex items-center justify-center font-mono text-lg font-extrabold shrink-0">
                  {currentMove}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {t.nextStepLabel(playbackIndex + 1, totalSteps)}
                  </div>
                  <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 mt-0.5">
                    {getMoveDescription(currentMove, language)}
                  </div>
                </div>
              </div>
            )
          )}

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0066FF] transition-all duration-200"
              style={{ width: `${(playbackIndex / totalSteps) * 100}%` }}
            />
          </div>

          {/* Transport & Speed Controls */}
          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpToStep(0)}
                disabled={playbackIndex === 0 && !activeAnimation}
                title={t.toStart}
                aria-label={t.toStart}
                className="btn-tactile p-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={stepBackward}
                disabled={playbackIndex === 0 || !!activeAnimation}
                title={t.prevStep}
                aria-label={t.prevStep}
                className="btn-tactile p-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0066FF] hover:bg-[#1D74FF] text-white font-bold text-xs cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    {t.pause}
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    {isCompleted ? t.replay : t.play}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={stepForward}
                disabled={playbackIndex >= totalSteps || !!activeAnimation}
                title={t.nextStep}
                aria-label={t.nextStep}
                className="btn-tactile p-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex items-center rounded-lg bg-zinc-100 dark:bg-[#0D0F12] p-1 border border-zinc-200 dark:border-zinc-800">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setPlaybackSpeed(sp)}
                  className={`px-2 py-1 rounded-md text-xs font-mono font-bold transition cursor-pointer ${
                    playbackSpeed === sp
                      ? 'bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  x{sp.toFixed(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step Timeline Section */}
        <div className="p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.timelineTitle}
            </h3>
            <span className="text-xs font-mono font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
              {playbackIndex}/{totalSteps}
            </span>
          </div>

          {stageRanges ? (
            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {stageRanges.map((stage) => {
                if (stage.moves.length === 0) return null;
                const stageTitle = language === 'en' ? stage.titleEn : stage.titleVi;
                const stageDesc = language === 'en' ? stage.descriptionEn : stage.descriptionVi;
                return (
                  <div key={stage.id} className="studio-inset p-2.5">
                    <div className="text-[11px] font-bold text-[#0066FF] dark:text-blue-400">
                      {stageTitle} ({t.stepsCount(stage.moves.length)})
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-2">{stageDesc}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {stage.moves.map((m, localIdx) => {
                        const idx = stage.start + localIdx;
                        const isDone = idx < playbackIndex;
                        const isCurrent = idx === playbackIndex;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => jumpToStep(idx)}
                            className={`btn-tactile px-2 py-1 rounded-md font-mono text-xs font-bold border cursor-pointer ${
                              isCurrent
                                ? 'bg-[#0066FF] text-white border-[#0066FF]'
                                : isDone
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400 dark:bg-[#111317] dark:text-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-500'
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-[220px] overflow-y-auto pr-1">
              {solutionMoves.map((m, idx) => {
                const isDone = idx < playbackIndex;
                const isCurrent = idx === playbackIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToStep(idx)}
                    className={`btn-tactile min-w-[36px] px-2.5 py-1.5 rounded-md font-mono text-xs font-bold border cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0066FF] text-white border-[#0066FF]'
                        : isDone
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400 dark:bg-[#0D0F12] dark:text-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-600'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {compareOpen && (
        <Suspense fallback={null}>
          <SolverComparisonModal isOpen={compareOpen} onClose={() => setCompareOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};
