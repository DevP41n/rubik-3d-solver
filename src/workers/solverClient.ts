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

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./solver.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<SolverMessage>) => {
      const data = event.data;
      if (data.type === 'READY') {
        this.isReady = true;
        this.readyListeners.forEach((cb) => cb(true));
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
      const error = new Error(err.message || 'Lỗi Web Worker Kociemba');
      for (const req of this.pending.values()) {
        req.reject(error);
      }
      this.pending.clear();
    };

    this.worker = worker;
    return worker;
  }

  warmup(): void {
    const worker = this.ensureWorker();
    if (!this.isReady) {
      worker.postMessage({ type: 'INIT' });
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
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({
        type: 'SOLVE',
        id,
        faceletString,
        maxDepth,
      });
    });
  }
}

export const kociembaClient = new KociembaWorkerClient();
