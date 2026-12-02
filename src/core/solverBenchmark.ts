import { CubeState, Move, isSolvedCube, toKociembaString } from './cubeModel';
import { SolverStage, solveCFOP } from './solverCFOP';
import { solveLBL } from './solverLBL';
import { solveRoux } from './solverRoux';
import { solveZZ } from './solverZZ';
import { kociembaClient } from '../workers/solverClient';

export type BenchmarkAlgorithm = 'kociemba' | 'cfop' | 'roux' | 'zz' | 'lbl';

export interface BenchmarkRow {
  algorithm: BenchmarkAlgorithm;
  moves: Move[];
  moveCount: number;
  durationMs: number;
  stages: SolverStage[] | null;
  status: 'done' | 'error';
  error?: string;
}

const yieldFrame = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Benchmarks all 5 solving methods against the exact same 54-sticker CubeState snapshot.
 */
export async function benchmarkAllFiveSolvers(cubeState: CubeState): Promise<BenchmarkRow[]> {
  const snapshot = cubeState.slice();

  if (isSolvedCube(snapshot)) {
    return (['kociemba', 'cfop', 'roux', 'zz', 'lbl'] as const).map((alg) => ({
      algorithm: alg,
      moves: [],
      moveCount: 0,
      durationMs: 0,
      stages: null,
      status: 'done',
    }));
  }

  const runSync = (
    algorithm: Exclude<BenchmarkAlgorithm, 'kociemba'>,
    fn: (state: CubeState, topColor: 'W') => { moves: Move[]; stages: SolverStage[] },
  ): BenchmarkRow => {
    try {
      const t0 = performance.now();
      const res = fn(snapshot, 'W');
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      return {
        algorithm,
        moves: res.moves,
        moveCount: res.moves.length,
        durationMs,
        stages: res.stages,
        status: 'done',
      };
    } catch (err) {
      return {
        algorithm,
        moves: [],
        moveCount: Infinity,
        durationMs: 0,
        stages: null,
        status: 'error',
        error: err instanceof Error ? err.message : 'Solver error',
      };
    }
  };

  let kociembaRow: BenchmarkRow;
  try {
    const facelets = toKociembaString(snapshot);
    const kRes = await kociembaClient.solve(facelets, 22);
    kociembaRow = {
      algorithm: 'kociemba',
      moves: kRes.moves,
      moveCount: kRes.moves.length,
      durationMs: kRes.durationMs,
      stages: null,
      status: 'done',
    };
  } catch (err) {
    kociembaRow = {
      algorithm: 'kociemba',
      moves: [],
      moveCount: Infinity,
      durationMs: 0,
      stages: null,
      status: 'error',
      error: err instanceof Error ? err.message : 'Worker error',
    };
  }

  await yieldFrame();
  const cfopRow = runSync('cfop', solveCFOP);

  await yieldFrame();
  const rouxRow = runSync('roux', solveRoux);

  await yieldFrame();
  const zzRow = runSync('zz', solveZZ);

  await yieldFrame();
  const lblRow = runSync('lbl', solveLBL);

  return [kociembaRow, cfopRow, rouxRow, zzRow, lblRow];
}
