export type TimerPenalty = 'OK' | '+2' | 'DNF';

export interface TimerSolveRecord {
  id: string;
  timeMs: number;
  penalty: TimerPenalty;
  scramble: string;
  timestamp: number;
}

export interface SessionStats {
  count: number;
  bestSingleMs: number | null;
  currentAo5Ms: number | null;
  bestAo5Ms: number | null;
  currentAo12Ms: number | null;
  bestAo12Ms: number | null;
  sessionMeanMs: number | null;
}

/**
 * Returns the effective time in milliseconds after applying WCA penalties.
 * +2 adds 2000ms; DNF returns Infinity.
 */
export function getEffectiveTimeMs(solve: Pick<TimerSolveRecord, 'timeMs' | 'penalty'>): number {
  if (solve.penalty === 'DNF') return Infinity;
  if (solve.penalty === '+2') return solve.timeMs + 2000;
  return solve.timeMs;
}

/**
 * Formats millisecond durations into standard speedcubing notation (SS.xx or M:SS.xx), or DNF.
 */
export function formatTimerMs(ms: number | null, decimals: 2 | 3 = 2): string {
  if (ms === null) return '—';
  if (!Number.isFinite(ms)) return 'DNF';

  const safeMs = Math.max(0, ms);
  const totalSeconds = safeMs / 1000;

  if (totalSeconds < 60) {
    return totalSeconds.toFixed(decimals);
  }

  const minutes = Math.floor(totalSeconds / 60);
  const remSeconds = totalSeconds - minutes * 60;
  const secStr = remSeconds.toFixed(decimals).padStart(decimals + 3, '0');
  return `${minutes}:${secStr}`;
}

export function formatSolveDisplay(solve: Pick<TimerSolveRecord, 'timeMs' | 'penalty'>): string {
  if (solve.penalty === 'DNF') return 'DNF';
  const base = formatTimerMs(getEffectiveTimeMs(solve), 2);
  return solve.penalty === '+2' ? `${base}+` : base;
}

/**
 * Computes a WCA-compliant trimmed average over a slice of N solves (N >= 3, e.g. 5 or 12).
 * Drops the single fastest and single slowest times (where DNF = Infinity).
 * If 2 or more solves in the window are DNF, returns Infinity (DNF).
 */
export function computeTrimmedAverage(solvesWindow: readonly TimerSolveRecord[]): number | null {
  const n = solvesWindow.length;
  if (n < 3) return null;

  const values = solvesWindow.map(getEffectiveTimeMs);
  const dnfCount = values.filter((v) => !Number.isFinite(v)).length;
  if (dnfCount >= 2) return Infinity;

  const sorted = values.slice().sort((a, b) => a - b);
  const trimmed = sorted.slice(1, n - 1);
  const sum = trimmed.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / trimmed.length);
}

/**
 * Computes session statistics assuming `solvesNewestFirst` has the most recent solve at index 0.
 */
export function computeSessionStats(solvesNewestFirst: readonly TimerSolveRecord[]): SessionStats {
  const count = solvesNewestFirst.length;
  if (count === 0) {
    return {
      count: 0,
      bestSingleMs: null,
      currentAo5Ms: null,
      bestAo5Ms: null,
      currentAo12Ms: null,
      bestAo12Ms: null,
      sessionMeanMs: null,
    };
  }

  let bestSingleMs = Infinity;
  let validSum = 0;
  let validCount = 0;

  for (const s of solvesNewestFirst) {
    const eff = getEffectiveTimeMs(s);
    if (eff < bestSingleMs) bestSingleMs = eff;
    if (Number.isFinite(eff)) {
      validSum += eff;
      validCount++;
    }
  }

  const currentAo5Ms = count >= 5 ? computeTrimmedAverage(solvesNewestFirst.slice(0, 5)) : null;
  let bestAo5Ms: number | null = null;
  if (count >= 5) {
    let best = Infinity;
    for (let i = 0; i <= count - 5; i++) {
      const avg = computeTrimmedAverage(solvesNewestFirst.slice(i, i + 5));
      if (avg !== null && avg < best) best = avg;
    }
    bestAo5Ms = best;
  }

  const currentAo12Ms = count >= 12 ? computeTrimmedAverage(solvesNewestFirst.slice(0, 12)) : null;
  let bestAo12Ms: number | null = null;
  if (count >= 12) {
    let best = Infinity;
    for (let i = 0; i <= count - 12; i++) {
      const avg = computeTrimmedAverage(solvesNewestFirst.slice(i, i + 12));
      if (avg !== null && avg < best) best = avg;
    }
    bestAo12Ms = best;
  }

  return {
    count,
    bestSingleMs,
    currentAo5Ms,
    bestAo5Ms,
    currentAo12Ms,
    bestAo12Ms,
    sessionMeanMs: validCount > 0 ? Math.round(validSum / validCount) : Infinity,
  };
}
