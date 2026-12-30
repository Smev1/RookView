import {
  buildReport,
  normalizeEngineScore,
  parseGame,
  terminalEvaluation,
} from './analysis.js';

const ENGINE_PATH = 'engine/stockfish-19-lite-single.js';
const INIT_TIMEOUT_MS = 45000;

function abortError() {
  return new DOMException('Analysis was cancelled.', 'AbortError');
}

/**
 * Parse one UCI "info" line. Only full-window, single-PV lines with a score and PV are used.
 */
export function parseInfoLine(line) {
  if (!line.startsWith('info ')) return null;
  if (line.includes(' lowerbound') || line.includes(' upperbound')) return null;

  const tokens = line.trim().split(/\s+/);
  let depth = null;
  let multipv = 1;
  let scoreType = null;
  let scoreValue = null;
  let pv = null;

  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];

    if (token === 'depth') {
      depth = Number(tokens[i + 1]);
      i += 1;
    } else if (token === 'multipv') {
      multipv = Number(tokens[i + 1]);
      i += 1;
    } else if (token === 'score') {
      scoreType = tokens[i + 1];
      scoreValue = Number(tokens[i + 2]);
      i += 2;
    } else if (token === 'pv') {
      pv = tokens.slice(i + 1).join(' ');
      break;
    }
  }

  if (
    multipv !== 1 ||
    !pv ||
    !['cp', 'mate'].includes(scoreType) ||
    !Number.isFinite(scoreValue) ||
    !Number.isFinite(depth)
  ) {
    return null;
  }

  return {
    depth,
    cp: scoreType === 'cp' ? scoreValue : null,
    mate: scoreType === 'mate' ? scoreValue : null,
    pv,
  };
}

/** Thin wrapper around the Stockfish WASM Web Worker. One position is searched at a time. */
export class StockfishEngine {
  constructor() {
    this.worker = null;
    this.waiters = new Set();
    this.pending = null;
    this.disposed = false;
  }

  async init() {
    if (this.worker) return;

    const workerUrl = `${import.meta.env.BASE_URL}${ENGINE_PATH}`;
    try {
      this.worker = new Worker(workerUrl);
    } catch {
      throw new Error('Stockfish could not start in this browser. Refresh the page and try again.');
    }

    this.worker.onmessage = (event) => {
      if (typeof event.data === 'string') this.handleLine(event.data);
    };
    this.worker.onerror = () => {
      this.fail(
        new Error('Stockfish failed to load. Check your connection and refresh the page.'),
      );
    };
    this.worker.onmessageerror = () => {
      this.fail(new Error('Stockfish sent a message this browser could not read.'));
    };

    const uciok = this.waitFor(
      (line) => line.trim() === 'uciok',
      INIT_TIMEOUT_MS,
      'Stockfish took too long to start. Refresh the page and try again.',
    );
    this.post('uci');
    await uciok;

    this.post('setoption name UCI_AnalyseMode value true');
    this.post('setoption name Hash value 32');

    const readyok = this.waitFor(
      (line) => line.trim() === 'readyok',
      INIT_TIMEOUT_MS,
      'Stockfish took too long to get ready. Refresh the page and try again.',
    );
    this.post('isready');
    await readyok;
  }

  post(command) {
    if (this.disposed || !this.worker) {
      throw new Error('Stockfish is not running.');
    }
    this.worker.postMessage(command);
  }

  waitFor(predicate, timeoutMs, timeoutMessage) {
    return new Promise((resolve, reject) => {
      const waiter = {
        predicate,
        resolve: (line) => {
          clearTimeout(timer);
          this.waiters.delete(waiter);
          resolve(line);
        },
        reject: (error) => {
          clearTimeout(timer);
          this.waiters.delete(waiter);
          reject(error);
        },
      };

      const timer = setTimeout(() => {
        waiter.reject(new Error(timeoutMessage));
      }, timeoutMs);

      this.waiters.add(waiter);
    });
  }

  handleLine(line) {
    for (const waiter of [...this.waiters]) {
      if (waiter.predicate(line)) waiter.resolve(line);
    }

    if (!this.pending) return;
    const pending = this.pending;

    if (line.startsWith('info ')) {
      const info = parseInfoLine(line);
      if (info) pending.info = info;
      return;
    }

    if (line.startsWith('bestmove')) {
      this.pending = null;
      const bestMove = line.trim().split(/\s+/)[1] || null;

      if (!pending.info) {
        pending.reject(new Error('Stockfish did not return an evaluation for this position.'));
        return;
      }

      pending.resolve({ ...pending.info, bestMove });
    }
  }

  /** Search one FEN to a fixed depth. Resolves with cp/mate, PV, reached depth and best move. */
  evaluate(fen, depth, { signal } = {}) {
    if (this.disposed || !this.worker) {
      return Promise.reject(new Error('Stockfish is not running.'));
    }
    if (signal?.aborted) return Promise.reject(abortError());
    if (this.pending) {
      return Promise.reject(new Error('Stockfish is already analyzing another position.'));
    }

    return new Promise((resolve, reject) => {
      const pending = { info: null, resolve: null, reject: null };

      const cleanup = () => {
        signal?.removeEventListener('abort', onAbort);
      };

      const onAbort = () => {
        if (this.pending === pending) {
          this.pending = null;
          try {
            this.post('stop');
          } catch {
            // The worker may already be gone.
          }
        }
        cleanup();
        reject(abortError());
      };

      pending.resolve = (value) => {
        cleanup();
        resolve(value);
      };
      pending.reject = (error) => {
        cleanup();
        reject(error);
      };

      this.pending = pending;
      signal?.addEventListener('abort', onAbort, { once: true });

      try {
        this.post(`position fen ${fen}`);
        this.post(`go depth ${depth}`);
      } catch (error) {
        if (this.pending === pending) this.pending = null;
        cleanup();
        reject(error);
      }
    });
  }

  fail(error) {
    this.dispose(error);
  }

  dispose(reason = abortError()) {
    if (this.disposed) return;
    this.disposed = true;

    for (const waiter of [...this.waiters]) waiter.reject(reason);
    this.waiters.clear();

    if (this.pending) {
      const pending = this.pending;
      this.pending = null;
      pending.reject(reason);
    }

    try {
      this.worker?.terminate();
    } catch {
      // Ignore termination errors.
    }
    this.worker = null;
  }
}

/**
 * Evaluate every position of a parsed game, one after another, then build the review report.
 * Everything runs locally in the browser through the Stockfish WASM Web Worker.
 */
export async function analyzeGame({ pgn, parsed, depth, signal, onProgress }) {
  const game = parsed || parseGame(pgn);
  if (!game.moves.length) {
    throw new Error('This PGN has no moves to analyze.');
  }

  const engine = new StockfishEngine();
  const onAbort = () => engine.dispose();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const total = game.positions.length;
    onProgress?.({ phase: 'loading', completed: 0, total, depth });

    await engine.init();
    if (signal?.aborted) throw abortError();

    onProgress?.({ phase: 'analyzing', completed: 0, total, depth });
    const evaluations = [];

    for (let index = 0; index < total; index += 1) {
      if (signal?.aborted) throw abortError();

      const fen = game.positions[index];
      const terminal = terminalEvaluation(fen);

      if (terminal) {
        evaluations.push(terminal);
      } else {
        const raw = await engine.evaluate(fen, depth, { signal });
        const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
        const score = normalizeEngineScore(raw, turn);
        evaluations.push({
          ...score,
          bestMove: raw.bestMove,
          pv: raw.pv || null,
          depth: raw.depth,
          terminal: null,
        });
      }

      onProgress?.({
        phase: 'analyzing',
        completed: index + 1,
        total,
        depth,
      });
    }

    if (signal?.aborted) throw abortError();
    return buildReport({ parsed: game, evaluations, depth });
  } finally {
    signal?.removeEventListener('abort', onAbort);
    engine.dispose();
  }
}
