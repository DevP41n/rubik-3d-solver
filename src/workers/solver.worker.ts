/// <reference lib="webworker" />
import Cube from 'cubejs';
import type { Move } from '../core/cubeModel';

let initialized = false;

interface InitRequest {
  type: 'INIT';
}

interface SolveRequest {
  type: 'SOLVE';
  id: number;
  faceletString: string;
  maxDepth?: number;
}

type WorkerRequest = InitRequest | SolveRequest;

function ensureInitialized(): number {
  if (initialized) return 0;
  const start = performance.now();
  Cube.initSolver();
  initialized = true;
  return Math.round(performance.now() - start);
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'INIT') {
    try {
      const initTimeMs = ensureInitialized();
      self.postMessage({ type: 'READY', initTimeMs });
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        id: -1,
        message: err instanceof Error ? err.message : 'Không thể khởi tạo Kociemba solver.',
      });
    }
    return;
  }

  if (msg.type === 'SOLVE') {
    try {
      ensureInitialized();
      const start = performance.now();
      const cube = Cube.fromString(msg.faceletString);
      if (cube.isSolved()) {
        self.postMessage({
          type: 'SOLVED',
          id: msg.id,
          moves: [] as Move[],
          durationMs: 0,
        });
        return;
      }
      const rawSolution = cube.solve(msg.maxDepth ?? 22).trim();
      const moves = rawSolution
        ? (rawSolution.split(/\s+/).filter(Boolean) as Move[])
        : [];
      const durationMs = Math.round(performance.now() - start);
      self.postMessage({
        type: 'SOLVED',
        id: msg.id,
        moves,
        durationMs,
      });
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        id: msg.id,
        message:
          err instanceof Error
            ? err.message
            : 'Không thể giải trạng thái này bằng Kociemba.',
      });
    }
  }
};
