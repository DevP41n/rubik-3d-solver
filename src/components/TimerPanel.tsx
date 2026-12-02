import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getMoveDescription } from '../core/cubeModel';
import {
  TimerPenalty,
  computeSessionStats,
  formatSolveDisplay,
  formatTimerMs,
  getEffectiveTimeMs,
} from '../core/timerStats';
import { UI_TEXT } from '../i18n/translations';
import { SolverAlgorithm, useCubeStore } from '../store/useCubeStore';
import { playSuccessChime, playTimerBeep } from '../utils/soundEffects';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer as TimerIcon,
  Trash2,
  X,
} from 'lucide-react';

type TimerPhase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running';

const HOLD_THRESHOLD_MS = 300;
const INSPECTION_LIMIT_MS = 15000;
const INSPECTION_DNF_MS = 17000;
const SOLVER_METHODS: readonly SolverAlgorithm[] = ['kociemba', 'cfop', 'roux', 'zz', 'lbl'];

export const TimerPanel: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const soundEnabled = useCubeStore((s) => s.soundEnabled);
  const timerSolves = useCubeStore((s) => s.timerSolves);
  const timerInspectionEnabled = useCubeStore((s) => s.timerInspectionEnabled);
  const timerScrambleMoves = useCubeStore((s) => s.timerScrambleMoves);
  const solverAlgorithm = useCubeStore((s) => s.solverAlgorithm);
  const isSolving = useCubeStore((s) => s.isSolving);
  const solveError = useCubeStore((s) => s.solveError);
  const solveDurationMs = useCubeStore((s) => s.solveDurationMs);
  const solutionMoves = useCubeStore((s) => s.solutionMoves);
  const solutionStages = useCubeStore((s) => s.solutionStages);
  const playbackIndex = useCubeStore((s) => s.playbackIndex);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);

  const nextTimerScramble = useCubeStore((s) => s.nextTimerScramble);
  const addTimerSolve = useCubeStore((s) => s.addTimerSolve);
  const updateTimerSolvePenalty = useCubeStore((s) => s.updateTimerSolvePenalty);
  const deleteTimerSolve = useCubeStore((s) => s.deleteTimerSolve);
  const clearTimerSolves = useCubeStore((s) => s.clearTimerSolves);
  const toggleTimerInspection = useCubeStore((s) => s.toggleTimerInspection);
  const loadTimerScrambleToCube = useCubeStore((s) => s.loadTimerScrambleToCube);
  const setSolverAlgorithm = useCubeStore((s) => s.setSolverAlgorithm);
  const solveTimerScramble = useCubeStore((s) => s.solveTimerScramble);
  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const jumpToStep = useCubeStore((s) => s.jumpToStep);
  const clearSolution = useCubeStore((s) => s.clearSolution);
  const setMode = useCubeStore((s) => s.setMode);

  const t = UI_TEXT[language].timer;
  const playbackText = UI_TEXT[language].playback;
  const solversMeta = UI_TEXT[language].solvers;

  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [displayMs, setDisplayMs] = useState<number | null>(null);
  const [inspectElapsedMs, setInspectElapsedMs] = useState(0);
  const [isNewPb, setIsNewPb] = useState(false);
  const [copiedFormula, setCopiedFormula] = useState(false);

  const phaseRef = useRef<TimerPhase>('idle');
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const prevBestRef = useRef<number>(Infinity);
  const stats = useMemo(() => computeSessionStats(timerSolves), [timerSolves]);

  const holdTimeoutRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const runStartMsRef = useRef(0);
  const inspectStartMsRef = useRef(0);
  const isInspectingRef = useRef(false);
  const inspectBeepRef = useRef({ w8: false, w12: false });
  const pendingPenaltyRef = useRef<TimerPenalty>('OK');
  const pointerActiveRef = useRef(false);
  const spaceDownRef = useRef(false);
  const justStoppedAtRef = useRef(0);

  const setPhaseSync = useCallback((next: TimerPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearHoldTimeout = useCallback(() => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startInspectionLoop = useCallback(() => {
    stopRaf();
    clearHoldTimeout();
    isInspectingRef.current = true;
    inspectStartMsRef.current = performance.now();
    inspectBeepRef.current = { w8: false, w12: false };
    pendingPenaltyRef.current = 'OK';
    setInspectElapsedMs(0);
    setIsNewPb(false);
    setPhaseSync('inspecting');

    const tick = () => {
      if (!isInspectingRef.current) return;
      const elapsed = performance.now() - inspectStartMsRef.current;
      setInspectElapsedMs(elapsed);
      if (elapsed >= 8000 && !inspectBeepRef.current.w8) {
        inspectBeepRef.current.w8 = true;
        playTimerBeep(soundRef.current, 'warning');
      }
      if (elapsed >= 12000 && !inspectBeepRef.current.w12) {
        inspectBeepRef.current.w12 = true;
        playTimerBeep(soundRef.current, 'warning');
      }
      if (phaseRef.current === 'inspecting' || phaseRef.current === 'holding' || phaseRef.current === 'ready') {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [clearHoldTimeout, setPhaseSync, stopRaf]);

  const cancelInspection = useCallback(() => {
    isInspectingRef.current = false;
    clearHoldTimeout();
    stopRaf();
    pendingPenaltyRef.current = 'OK';
    setInspectElapsedMs(0);
    setPhaseSync('idle');
  }, [clearHoldTimeout, setPhaseSync, stopRaf]);

  const startRunningTimer = useCallback(() => {
    stopRaf();
    clearHoldTimeout();
    clearSolution();

    let penalty: TimerPenalty = 'OK';
    if (isInspectingRef.current) {
      const elapsedInsp = performance.now() - inspectStartMsRef.current;
      if (elapsedInsp > INSPECTION_DNF_MS) penalty = 'DNF';
      else if (elapsedInsp > INSPECTION_LIMIT_MS) penalty = '+2';
    }
    pendingPenaltyRef.current = penalty;
    isInspectingRef.current = false;

    const currentBest = computeSessionStats(useCubeStore.getState().timerSolves).bestSingleMs ?? Infinity;
    prevBestRef.current = currentBest;

    runStartMsRef.current = performance.now();
    setDisplayMs(0);
    setIsNewPb(false);
    setPhaseSync('running');
    playTimerBeep(soundRef.current, 'start');

    const tick = () => {
      if (phaseRef.current !== 'running') return;
      setDisplayMs(performance.now() - runStartMsRef.current);
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [clearHoldTimeout, clearSolution, setPhaseSync, stopRaf]);

  const stopRunningTimer = useCallback(() => {
    if (phaseRef.current !== 'running') return;
    stopRaf();
    const finalMs = Math.max(10, Math.round(performance.now() - runStartMsRef.current));
    const penalty = pendingPenaltyRef.current;
    pendingPenaltyRef.current = 'OK';
    justStoppedAtRef.current = performance.now();

    setDisplayMs(finalMs);
    setPhaseSync('idle');
    addTimerSolve(finalMs, penalty);

    const effective = penalty === 'DNF' ? Infinity : penalty === '+2' ? finalMs + 2000 : finalMs;
    if (effective < prevBestRef.current && Number.isFinite(effective)) {
      setIsNewPb(true);
      playSuccessChime(soundRef.current);
    } else {
      playTimerBeep(soundRef.current, 'stop');
    }
  }, [addTimerSolve, setPhaseSync, stopRaf]);

  const beginHold = useCallback(() => {
    if (performance.now() - justStoppedAtRef.current < 180) return;
    if (phaseRef.current !== 'idle' && phaseRef.current !== 'inspecting') return;

    setIsNewPb(false);
    setPhaseSync('holding');
    clearHoldTimeout();
    holdTimeoutRef.current = window.setTimeout(() => {
      holdTimeoutRef.current = null;
      if (phaseRef.current === 'holding') {
        setPhaseSync('ready');
        playTimerBeep(soundRef.current, 'ready');
      }
    }, HOLD_THRESHOLD_MS);
  }, [clearHoldTimeout, setPhaseSync]);

  const releaseHold = useCallback(
    (allowInspectionTap: boolean) => {
      clearHoldTimeout();
      if (phaseRef.current === 'ready') {
        startRunningTimer();
        return;
      }
      if (phaseRef.current === 'holding') {
        if (isInspectingRef.current) {
          setPhaseSync('inspecting');
        } else if (allowInspectionTap && timerInspectionEnabled) {
          startInspectionLoop();
        } else {
          setPhaseSync('idle');
        }
      }
    },
    [clearHoldTimeout, setPhaseSync, startInspectionLoop, startRunningTimer, timerInspectionEnabled],
  );

  // Clean up timers/RAF on unmount
  useEffect(() => {
    return () => {
      clearHoldTimeout();
      stopRaf();
    };
  }, [clearHoldTimeout, stopRaf]);

  // Global keyboard support (Space hold -> release to start, any key to stop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (phaseRef.current === 'running') {
        if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'F5', 'F12'].includes(e.key)) return;
        e.preventDefault();
        stopRunningTimer();
        return;
      }

      if (e.key === 'Escape' && isInspectingRef.current) {
        e.preventDefault();
        cancelInspection();
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLButtonElement) {
          document.activeElement.blur();
        }
        if (e.repeat || spaceDownRef.current) return;
        spaceDownRef.current = true;
        beginHold();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        spaceDownRef.current = false;
        releaseHold(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [beginHold, cancelInspection, releaseHold, stopRunningTimer]);

  const latestSolve = timerSolves[0] ?? null;

  const heroText = useMemo(() => {
    if (phase === 'inspecting' || (isInspectingRef.current && (phase === 'holding' || phase === 'ready'))) {
      if (inspectElapsedMs > INSPECTION_DNF_MS) return 'DNF';
      if (inspectElapsedMs > INSPECTION_LIMIT_MS) return '+2';
      const remainingSec = Math.ceil((INSPECTION_LIMIT_MS - inspectElapsedMs) / 1000);
      return `${Math.max(1, remainingSec)}`;
    }
    if (phase === 'running') {
      return formatTimerMs(displayMs ?? 0, 2);
    }
    if (latestSolve) {
      return formatSolveDisplay(latestSolve);
    }
    return displayMs !== null ? formatTimerMs(displayMs, 2) : '0.00';
  }, [displayMs, inspectElapsedMs, latestSolve, phase]);

  const heroColorClass =
    phase === 'ready'
      ? 'text-emerald-500 dark:text-emerald-400'
      : phase === 'holding'
      ? 'text-amber-500 dark:text-amber-400'
      : phase === 'inspecting'
      ? inspectElapsedMs >= 12000
        ? 'text-rose-500 dark:text-rose-400'
        : inspectElapsedMs >= 8000
        ? 'text-amber-500 dark:text-amber-400'
        : 'text-sky-600 dark:text-sky-400'
      : 'text-slate-900 dark:text-white';

  const sparkPoints = useMemo(() => {
    const chrono = timerSolves
      .slice(0, 30)
      .reverse()
      .map((s) => getEffectiveTimeMs(s))
      .filter((v) => Number.isFinite(v));
    if (chrono.length < 2) return null;
    const min = Math.min(...chrono);
    const max = Math.max(...chrono);
    const span = Math.max(1, max - min);
    return chrono
      .map((val, idx) => {
        const x = (idx / (chrono.length - 1)) * 280 + 10;
        const y = 44 - ((val - min) / span) * 32;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [timerSolves]);

  const isBusy = phase !== 'idle';
  const totalSolSteps = solutionMoves.length;
  const isSolCompleted = totalSolSteps > 0 && playbackIndex >= totalSolSteps;
  const currentSolMove = playbackIndex < totalSolSteps ? solutionMoves[playbackIndex] : null;
  const formulaString = useMemo(() => solutionMoves.join(' '), [solutionMoves]);

  const stageRanges = useMemo(() => {
    if (!solutionStages) return null;
    let offset = 0;
    return solutionStages.map((st) => {
      const start = offset;
      offset += st.moves.length;
      return { ...st, start };
    });
  }, [solutionStages]);

  const handleCopyFormula = async () => {
    if (!formulaString) return;
    try {
      await navigator.clipboard?.writeText(formulaString);
      setCopiedFormula(true);
      window.setTimeout(() => setCopiedFormula(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Scramble + Controls Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <TimerIcon className="w-4 h-4 text-sky-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.title}</h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={toggleTimerInspection}
              data-testid="timer-inspection-toggle"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-40 ${
                timerInspectionEnabled
                  ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                  : 'bg-slate-100 border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Eye className="w-3 h-3" />
              {t.inspectionToggle}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={nextTimerScramble}
              data-testid="timer-new-scramble-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer disabled:opacity-40"
            >
              <Shuffle className="w-3 h-3" />
              {t.newScramble}
            </button>
          </div>
        </div>

        {/* WCA Scramble String */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 px-3 py-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            {t.scrambleLabel}
          </div>
          <div
            data-testid="timer-scramble-text"
            className="font-mono text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-relaxed tracking-wide"
          >
            {timerScrambleMoves.join(' ')}
          </div>
        </div>

        {/* Interactive Timer Pad */}
        <div
          role="button"
          tabIndex={0}
          data-testid="wca-timer-pad"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            if (phaseRef.current === 'running') {
              stopRunningTimer();
              return;
            }
            pointerActiveRef.current = true;
            beginHold();
          }}
          onPointerUp={() => {
            if (!pointerActiveRef.current) return;
            pointerActiveRef.current = false;
            releaseHold(false);
          }}
          onPointerCancel={() => {
            if (!pointerActiveRef.current) return;
            pointerActiveRef.current = false;
            releaseHold(false);
          }}
          onPointerLeave={() => {
            if (pointerActiveRef.current && (phaseRef.current === 'holding' || phaseRef.current === 'ready')) {
              pointerActiveRef.current = false;
              clearHoldTimeout();
              setPhaseSync(isInspectingRef.current ? 'inspecting' : 'idle');
            }
          }}
          className={`touch-none select-none min-h-[144px] sm:min-h-0 flex flex-col items-center justify-center rounded-2xl border-2 py-6 px-4 sm:p-6 text-center transition cursor-pointer outline-none ${
            phase === 'ready'
              ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/30'
              : phase === 'holding'
              ? 'border-amber-400 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/30'
              : phase === 'running'
              ? 'border-sky-400 bg-sky-50/60 dark:border-sky-500 dark:bg-sky-950/25'
              : 'border-slate-200 hover:border-sky-400/70 bg-slate-50/80 dark:border-slate-800 dark:hover:border-sky-500/60 dark:bg-slate-950/70'
          }`}
        >
          {isNewPb && phase === 'idle' && (
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40 mb-2">
              <Award className="w-3.5 h-3.5" />
              {t.pbBadge}
            </div>
          )}

          <div
            data-testid="timer-display"
            className={`font-mono tabular-nums text-5xl sm:text-6xl font-black tracking-tight transition-colors ${heroColorClass}`}
          >
            {heroText}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5">
            {phase === 'running'
              ? t.stopHint
              : phase === 'ready'
              ? t.readyRelease
              : phase === 'holding'
              ? t.holdKeeping
              : t.holdHint}
          </p>
        </div>

        {/* Inspection Quick Trigger + Latest Solve Penalty Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {timerInspectionEnabled && phase === 'idle' ? (
            <button
              type="button"
              onClick={startInspectionLoop}
              data-testid="start-inspection-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border-amber-500/40 dark:text-amber-200 transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {t.startInspection}
            </button>
          ) : phase === 'inspecting' ? (
            <button
              type="button"
              onClick={cancelInspection}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-200 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {t.cancelInspection}
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.singleLabel}:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {latestSolve ? formatSolveDisplay(latestSolve) : '—'}
              </strong>
            </span>
          )}

          {latestSolve && phase === 'idle' && (
            <div className="flex items-center gap-1">
              {(['OK', '+2', 'DNF'] as const).map((pen) => (
                <button
                  key={pen}
                  type="button"
                  data-testid={`latest-penalty-${pen}`}
                  onClick={() => updateTimerSolvePenalty(latestSolve.id, pen)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    latestSolve.penalty === pen
                      ? pen === 'DNF'
                        ? 'bg-rose-500 text-white border-rose-500'
                        : pen === '+2'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {pen}
                </button>
              ))}
              <button
                type="button"
                onClick={() => deleteTimerSolve(latestSolve.id)}
                title="Delete"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 dark:bg-slate-800 dark:hover:bg-rose-500/20 dark:text-slate-400 dark:hover:text-rose-300 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* WCA Session Statistics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm">
          <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            {t.bestSingleLabel}
          </div>
          <div data-testid="stat-best-single" className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatTimerMs(stats.bestSingleMs, 2)}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm">
          <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            {t.ao5Label}
          </div>
          <div data-testid="stat-ao5" className="text-base font-black font-mono text-sky-600 dark:text-sky-400 mt-0.5">
            {formatTimerMs(stats.currentAo5Ms, 2)}
          </div>
          {stats.bestAo5Ms !== null && (
            <div className="text-[10px] text-slate-500">
              {t.bestAo5Label}: {formatTimerMs(stats.bestAo5Ms, 2)}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm">
          <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            {t.ao12Label}
          </div>
          <div data-testid="stat-ao12" className="text-base font-black font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
            {formatTimerMs(stats.currentAo12Ms, 2)}
          </div>
          {stats.bestAo12Ms !== null && (
            <div className="text-[10px] text-slate-500">
              {t.bestAo12Label}: {formatTimerMs(stats.bestAo12Ms, 2)}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm">
          <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            {t.meanLabel}
          </div>
          <div className="text-base font-black font-mono text-slate-800 dark:text-slate-100 mt-0.5">
            {formatTimerMs(stats.sessionMeanMs, 2)}
          </div>
          <div className="text-[10px] text-slate-500">{t.solvesCount(stats.count)}</div>
        </div>
      </div>

      {/* Solution & Formula Reconstruction Card for Active / Selected Scramble */}
      <div
        data-testid="timer-solver-card"
        className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3"
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-500" />
              {t.solverCardTitle}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {t.solverCardSubtitle}
            </p>
          </div>

          {totalSolSteps > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                data-testid="timer-solution-badge"
                className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30"
              >
                {totalSolSteps} {t.stepsUnit}
              </span>
              {solveDurationMs !== null && (
                <span className="text-[11px] text-slate-500">{solveDurationMs}ms</span>
              )}
              <button
                type="button"
                onClick={() => setMode('solve')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                {t.openFullSolver}
              </button>
            </div>
          )}
        </div>

        {/* 5-Method Selector Pills */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-1">
          {SOLVER_METHODS.map((alg) => {
            const active = solverAlgorithm === alg;
            const meta = solversMeta[alg];
            return (
              <button
                key={alg}
                type="button"
                disabled={isBusy || isSolving}
                data-testid={`timer-method-${alg}`}
                onClick={() => {
                  if (totalSolSteps > 0) {
                    void solveTimerScramble(alg);
                  } else {
                    setSolverAlgorithm(alg);
                  }
                }}
                className={`px-1.5 py-1.5 rounded-xl border text-center transition cursor-pointer disabled:opacity-40 ${
                  active
                    ? 'bg-sky-50 border-sky-500 text-sky-700 ring-1 ring-sky-400/30 dark:bg-sky-500/15 dark:border-sky-400 dark:text-sky-300'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 dark:bg-slate-950/60 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="text-[11px] font-bold truncate">
                  {alg === 'cfop' ? 'CFOP' : alg === 'zz' ? 'ZZ' : alg === 'lbl' ? 'LBL' : meta.name}
                </div>
                <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                  {meta.badge}
                </div>
              </button>
            );
          })}
        </div>

        {solveError && <p className="text-xs text-rose-600 dark:text-rose-400">{solveError}</p>}

        {totalSolSteps === 0 ? (
          <button
            type="button"
            disabled={isBusy || isSolving}
            onClick={() => void solveTimerScramble()}
            data-testid="timer-solve-btn"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 disabled:opacity-50 text-white shadow-md transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {isSolving ? t.solvingBtn : t.solveScrambleBtn}
          </button>
        ) : (
          <div className="space-y-2.5">
            {/* Active Move Step + 3D Transport Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-2.5">
              {isSolCompleted ? (
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{playbackText.completedTitle}</span>
                </div>
              ) : (
                currentSolMove && (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-sky-100 border border-sky-300 text-sky-700 dark:bg-sky-500/15 dark:border-sky-400/40 dark:text-sky-300 flex items-center justify-center text-sm font-black shrink-0">
                      {currentSolMove}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">
                        {playbackText.nextStepLabel(playbackIndex + 1, totalSolSteps)}
                      </div>
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {getMoveDescription(currentSolMove, language)}
                      </div>
                    </div>
                  </div>
                )
              )}

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => jumpToStep(0)}
                  disabled={playbackIndex === 0 && !activeAnimation}
                  title={playbackText.toStart}
                  className="p-1.5 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-40 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stepBackward}
                  disabled={playbackIndex === 0 || !!activeAnimation}
                  title={playbackText.prevStep}
                  className="p-1.5 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-40 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  data-testid="timer-play-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 font-bold text-xs transition cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      {playbackText.pause}
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {isSolCompleted ? playbackText.replay : playbackText.play}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={stepForward}
                  disabled={playbackIndex >= totalSolSteps || !!activeAnimation}
                  title={playbackText.nextStep}
                  data-testid="timer-step-fwd-btn"
                  className="p-1.5 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-40 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Selectable Formula String + Copy */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.formulaLabel}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyFormula()}
                  data-testid="timer-copy-formula-btn"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  {copiedFormula ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      {t.copiedFormula}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      {t.copyFormula}
                    </>
                  )}
                </button>
              </div>
              <div
                data-testid="timer-formula-text"
                className="font-mono text-xs font-semibold text-slate-800 dark:text-sky-200 leading-relaxed select-all break-words"
              >
                {formulaString}
              </div>
            </div>

            {/* Stage-by-Stage / Clickable Move Chips */}
            {stageRanges ? (
              <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
                {stageRanges.map((st) => {
                  if (st.moves.length === 0) return null;
                  const stageTitle = language === 'en' ? st.titleEn : st.titleVi;
                  return (
                    <div
                      key={st.id}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 p-2"
                    >
                      <div className="text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-1">
                        {stageTitle} ({st.moves.length})
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {st.moves.map((m, localIdx) => {
                          const idx = st.start + localIdx;
                          const isDone = idx < playbackIndex;
                          const isCur = idx === playbackIndex;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => jumpToStep(idx)}
                              className={`px-1.5 py-0.5 rounded text-[11px] font-bold border transition cursor-pointer ${
                                isCur
                                  ? 'bg-sky-500 text-white dark:text-slate-950 border-sky-400'
                                  : isDone
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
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
              <div className="flex flex-wrap gap-1 max-h-[140px] overflow-y-auto pr-1">
                {solutionMoves.map((m, idx) => {
                  const isDone = idx < playbackIndex;
                  const isCur = idx === playbackIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => jumpToStep(idx)}
                      className={`min-w-[30px] px-2 py-0.5 rounded text-[11px] font-bold border transition cursor-pointer ${
                        isCur
                          ? 'bg-sky-500 text-white dark:text-slate-950 border-sky-400'
                          : isDone
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sparkline + Session Solve History */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5 text-sky-500" />
            {t.historyTitle}
          </h3>

          {timerSolves.length > 0 && (
            <button
              type="button"
              onClick={clearTimerSolves}
              data-testid="clear-timer-history-btn"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 dark:bg-slate-800 dark:hover:bg-rose-500/20 dark:text-slate-300 dark:hover:text-rose-300 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t.clearAll}
            </button>
          )}
        </div>

        {sparkPoints && (
          <svg
            viewBox="0 0 300 54"
            className="w-full h-12 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800"
          >
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={sparkPoints}
            />
          </svg>
        )}

        {timerSolves.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
            {t.emptyHistory}
          </p>
        ) : (
          <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
            {timerSolves.map((solve, idx) => {
              const solveNumber = timerSolves.length - idx;
              return (
                <div
                  key={solve.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-semibold text-slate-400 w-6 shrink-0">
                      #{solveNumber}
                    </span>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        solve.penalty === 'DNF'
                          ? 'text-rose-600 dark:text-rose-400'
                          : solve.penalty === '+2'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatSolveDisplay(solve)}
                    </span>
                    <button
                      type="button"
                      onClick={() => loadTimerScrambleToCube(solve.scramble)}
                      title={t.previewScrambleTitle}
                      className="text-[10px] font-mono text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-300 truncate text-left cursor-pointer"
                    >
                      {solve.scramble}
                    </button>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || isSolving}
                      data-testid={`timer-history-solve-${idx}`}
                      onClick={() => void solveTimerScramble(solverAlgorithm, solve.scramble)}
                      title={t.solveScrambleBtn}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:border-sky-500/30 dark:text-sky-300 transition cursor-pointer disabled:opacity-40"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      {t.historySolveBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTimerSolvePenalty(solve.id, solve.penalty === '+2' ? 'OK' : '+2')
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        solve.penalty === '+2'
                          ? 'bg-amber-500 text-white'
                          : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      +2
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTimerSolvePenalty(solve.id, solve.penalty === 'DNF' ? 'OK' : 'DNF')
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        solve.penalty === 'DNF'
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      DNF
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTimerSolve(solve.id)}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
