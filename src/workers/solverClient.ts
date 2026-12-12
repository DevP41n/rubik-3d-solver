import type { Move } from '../core/cubeModel';

interface SolverReadyMsg {
  type: 'READY';
  initTimeMs: number;
}

interface SolverSolvedMsg {
  type: 'SOLVED';
  id: number;
  moves: Move[];
  durationMs: number;
}

interface SolverErrorMsg {
  type: 'ERROR';
  id: number;
  message: string;
}

type SolverMessage = SolverReadyMsg | SolverSolvedMsg | SolverErrorMsg;

class KociembaWorkerClient {
  private worker: Worker | null = null;
  private workerUnavailable = false;
  private fallbackInitialized = false;
  private nextId = 1;
  private isReady = false;
  private readyListeners = new Set<(ready: boolean) => void>();
  private pending = new Map<
    number,
    {
      resolve: (res: { moves: Move[]; durationMs: number }) => void;
      reject: (err: Error) => void;
    }
  >();

  private notifyReady(): void {
    this.isReady = true;
    this.readyListeners.forEach((cb) => cb(true));
  }

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (this.workerUnavailable || typeof Worker === 'undefined') {
      this.workerUnavailable = true;
      return null;
    }

    try {
      const worker = new Worker(new URL('./solver.worker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event: MessageEvent<SolverMessage>) => {
        const data = event.data;
        if (data.type === 'READY') {
          this.notifyReady();
          return;
        }
        const req = this.pending.get(data.id);
        if (!req) return;
        this.pending.delete(data.id);

        if (data.type === 'SOLVED') {
          req.resolve({ moves: data.moves, durationMs: data.durationMs });
        } else {
          req.reject(new Error(data.message));
        }
      };

      worker.onerror = (err) => {
        this.workerUnavailable = true;
        this.worker = null;
        const error = new Error(err.message || 'Lỗi Web Worker Kociemba');
        for (const req of this.pending.values()) {
          req.reject(error);
        }
        this.pending.clear();
      };

      this.worker = worker;
      return worker;
    } catch {
      this.workerUnavailable = true;
      return null;
    }
  }

  private async solveOnMainThread(
    faceletString: string,
    maxDepth: number,
  ): Promise<{ moves: Move[]; durationMs: number }> {
    const mod = await import('cubejs');
    const Cube = mod.default;
    if (!this.fallbackInitialized) {
      Cube.initSolver();
      this.fallbackInitialized = true;
      this.notifyReady();
    }
    const start = performance.now();
    const cube = Cube.fromString(faceletString);
    if (cube.isSolved()) {
      return { moves: [], durationMs: 0 };
    }
    const rawSolution = cube.solve(maxDepth).trim();
    const moves = rawSolution
      ? (rawSolution.split(/\s+/).filter(Boolean) as Move[])
      : [];
    return { moves, durationMs: Math.round(performance.now() - start) };
  }

  warmup(): void {
    const worker = this.ensureWorker();
    if (worker && !this.isReady) {
      try {
        worker.postMessage({ type: 'INIT' });
      } catch {
        this.workerUnavailable = true;
        this.worker = null;
      }
    }
  }

  subscribeReady(listener: (ready: boolean) => void): () => void {
    this.readyListeners.add(listener);
    if (this.isReady) listener(true);
    return () => {
      this.readyListeners.delete(listener);
    };
  }

  solve(faceletString: string, maxDepth = 22): Promise<{ moves: Move[]; durationMs: number }> {
    const worker = this.ensureWorker();
    if (!worker) {
      return this.solveOnMainThread(faceletString, maxDepth);
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        worker.postMessage({
          type: 'SOLVE',
          id,
          faceletString,
          maxDepth,
        });
      } catch {
        this.pending.delete(id);
        this.workerUnavailable = true;
        this.worker = null;
        this.solveOnMainThread(faceletString, maxDepth).then(resolve, reject);
      }
    });
  }
}

export const kociembaClient = new KociembaWorkerClient();
