import { Chess } from 'chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const DEPTH_OPTIONS = [
  { value: 10, label: '10 · Fast' },
  { value: 12, label: '12 · Quick' },
  { value: 14, label: '14 · Balanced' },
  { value: 16, label: '16 · Deep' },
  { value: 18, label: '18 · Slow' },
];
export const DEFAULT_DEPTH = 14;

export const CLASSIFICATIONS = ['brilliant', 'best', 'good', 'inaccuracy', 'mistake', 'blunder'];
export const CLASS_LABELS = {
  brilliant: 'Brilliant',
  best: 'Best',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
};
export const BAD_CLASSIFICATIONS = ['inaccuracy', 'mistake', 'blunder'];

export const PIECE_NAMES = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};
export const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Lichess-style expected-score curve. 50 = even, 100 = White wins, 0 = Black wins.
const WIN_PROBABILITY_COEFFICIENT = 0.00368208;
const MATE_PAWNS = 10;

// Expected-points-lost thresholds, in percentage points of win probability.
const BEST_DROP = 0.5;
const GOOD_DROP = 2;
const INACCURACY_DROP = 5;
const MISTAKE_DROP = 10;

// Local Game Rating estimate. Missing inputs use hardcoded defaults (no database).
export const GAME_RATING_DEFAULTS = {
  playerElo: 1500,
  opponentElo: 1500,
  playerAccuracy: 50,
  opponentAccuracy: 50,
  result: 0.5,
};
const GAME_RATING_MIN = 100;
const GAME_RATING_MAX = 3500;
const GAME_RATING_STEP = 50;
const EXPECTED_ACCURACY_BASE = 64;
const EXPECTED_ACCURACY_ELO_DIVISOR = 100;
const EXPECTED_ACCURACY_MIN = 50;
const EXPECTED_ACCURACY_MAX = 95;
const ACCURACY_DELTA_WEIGHT = 20;
const RELATIVE_ACCURACY_WEIGHT = 15;
const RESULT_BONUS_WIN = 200;
const RESULT_BONUS_LOSS = -200;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Parse a PGN into the positions and verbose moves needed for review.
 * Throws Error with a user-facing message when the PGN cannot be used.
 */
export function parseGame(pgn) {
  const clean = String(pgn ?? '').trim();
  if (!clean) {
    throw new Error('Paste a PGN before you analyze.');
  }

  const chess = new Chess();
  try {
    chess.loadPgn(clean);
  } catch {
    throw new Error('This PGN is not valid. Check the moves and try again.');
  }

  const headers = chess.getHeaders();
  const variant = (headers.Variant || '').toLowerCase();
  if (variant && !['standard', 'chess', 'from position', 'standard chess'].includes(variant)) {
    throw new Error('Only standard chess games can be analyzed.');
  }

  const history = chess.history({ verbose: true });
  if (!history.length) {
    throw new Error('This PGN has no moves to analyze.');
  }

  // Clock comments look like {[%clk 0:02:58]}. They belong to the position after the move.
  const clockByFen = new Map();
  for (const entry of chess.getComments?.() ?? []) {
    const match = /\[%clk\s+([^\]]+)\]/.exec(entry.comment);
    const clock = match ? formatClockTime(match[1]) : null;
    if (clock) clockByFen.set(entry.fen, clock);
  }
  const moves = history.map((move) => ({
    ...move,
    clock: clockByFen.get(move.after) ?? null,
  }));

  const startFen = moves[0].before || START_FEN;
  const positions = [startFen, ...moves.map((move) => move.after)];

  return { headers, startFen, moves, positions };
}

/** Turn a PGN clock value (H:MM:SS or H:MM:SS.t) into a short label like 2:58 or 1:02:03. */
export function formatClockTime(raw) {
  const match = /^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(String(raw ?? '').trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (minutes > 59 || seconds >= 60) return null;

  const secText = match[3].padStart(2, '0');
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${secText}`;
  return `${minutes}:${secText}`;
}

/**
 * Evaluation for a position where the game has already ended.
 * Returns null when the engine still needs to evaluate the position.
 */
export function terminalEvaluation(fen) {
  const chess = new Chess(fen);

  if (chess.isCheckmate()) {
    const sideToMove = chess.turn();
    return {
      cp: null,
      mate: 0,
      mateWinner: sideToMove === 'w' ? 'b' : 'w',
      bestMove: null,
      depth: null,
      terminal: 'checkmate',
    };
  }

  if (chess.isDraw()) {
    return {
      cp: 0,
      mate: null,
      mateWinner: null,
      bestMove: null,
      depth: null,
      terminal: 'draw',
    };
  }

  return null;
}

/**
 * Convert an engine score (side-to-move point of view) to White's point of view.
 * `mate` is stored as a positive move count plus the player who delivers mate.
 */
export function normalizeEngineScore(raw, turn) {
  if (raw.mate !== null && raw.mate !== undefined) {
    let signedMate = raw.mate;
    if (turn === 'b') signedMate = -signedMate;

    let mateWinner;
    if (signedMate === 0) {
      mateWinner = turn === 'w' ? 'b' : 'w';
    } else {
      mateWinner = signedMate > 0 ? 'w' : 'b';
    }

    return { cp: null, mate: Math.abs(signedMate), mateWinner };
  }

  const cp = raw.cp ?? 0;
  return { cp: turn === 'b' ? -cp : cp, mate: null, mateWinner: null };
}

/** White's expected score in percent, from White's point of view. */
export function winProbability(evaluation) {
  if (!evaluation) return 50;

  if (evaluation.mate !== null && evaluation.mate !== undefined) {
    if (evaluation.mateWinner === 'w') return 100;
    if (evaluation.mateWinner === 'b') return 0;
    return 50;
  }

  const cp = clamp(evaluation.cp ?? 0, -10000, 10000);
  return 50 + 50 * (2 / (1 + Math.exp(-WIN_PROBABILITY_COEFFICIENT * cp)) - 1);
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Local Elo estimate for one game, with hardcoded defaults (no database).
 * Inputs: playerElo (R_A), opponentElo (R_B), playerAccuracy (A_A),
 * opponentAccuracy (A_B) and result (1 = win, 0.5 = draw, 0 = loss).
 * Missing ratings default to 1500, missing accuracies to 50 and a missing
 * result to a draw. This is a local heuristic, not an official rating.
 */
export function estimateGameRating({
  playerElo,
  opponentElo,
  playerAccuracy,
  opponentAccuracy,
  result,
  player_elo,
  opponent_elo,
  player_accuracy,
  opponent_accuracy,
} = {}) {
  const ownEloValue = toFiniteNumber(playerElo ?? player_elo);
  const opponentEloValue = toFiniteNumber(opponentElo ?? opponent_elo);
  const ownAccuracyValue = toFiniteNumber(playerAccuracy ?? player_accuracy);
  const opponentAccuracyValue = toFiniteNumber(
    opponentAccuracy ?? opponent_accuracy,
  );

  // R_A and R_B
  const R_A =
    ownEloValue !== null && ownEloValue > 0
      ? ownEloValue
      : GAME_RATING_DEFAULTS.playerElo;
  const R_B =
    opponentEloValue !== null && opponentEloValue > 0
      ? opponentEloValue
      : GAME_RATING_DEFAULTS.opponentElo;

  // A_A and A_B
  const A_A =
    ownAccuracyValue !== null
      ? ownAccuracyValue
      : GAME_RATING_DEFAULTS.playerAccuracy;
  const A_B =
    opponentAccuracyValue !== null
      ? opponentAccuracyValue
      : GAME_RATING_DEFAULTS.opponentAccuracy;

  const resultValue = toFiniteNumber(result);
  const gameResult =
    resultValue === 1 || resultValue === 0.5 || resultValue === 0
      ? resultValue
      : GAME_RATING_DEFAULTS.result;

  // 1. Base anchor
  const baseElo = (R_A + R_B) / 2;

  // 2. Expected accuracy at the base anchor, and accuracy delta
  const expectedAccuracy = clamp(
    EXPECTED_ACCURACY_BASE + baseElo / EXPECTED_ACCURACY_ELO_DIVISOR,
    EXPECTED_ACCURACY_MIN,
    EXPECTED_ACCURACY_MAX,
  );
  const accuracyDelta = ACCURACY_DELTA_WEIGHT * (A_A - expectedAccuracy);

  // 3. Relative accuracy gap
  const relativeDelta = RELATIVE_ACCURACY_WEIGHT * (A_A - A_B);

  // 4. Result bonus
  const resultBonus =
    gameResult === 1
      ? RESULT_BONUS_WIN
      : gameResult === 0
        ? RESULT_BONUS_LOSS
        : 0;

  // 5. Final estimate, clamped and rounded to the nearest 50
  const estimate = clamp(
    baseElo + 0.5 * accuracyDelta + 0.5 * relativeDelta + resultBonus,
    GAME_RATING_MIN,
    GAME_RATING_MAX,
  );
  return Math.round(estimate / GAME_RATING_STEP) * GAME_RATING_STEP;
}

/** Evaluation in pawns from one player's point of view. Mate is treated as +/−10 pawns. */
export function evaluationToPawns(evaluation, color) {
  if (!evaluation) return 0;

  if (evaluation.mate !== null && evaluation.mate !== undefined) {
    return evaluation.mateWinner === color ? MATE_PAWNS : -MATE_PAWNS;
  }

  const cp = evaluation.cp ?? 0;
  return (color === 'w' ? cp : -cp) / 100;
}

/** Format an evaluation for display, always from White's point of view. */
export function formatEvaluation(evaluation) {
  if (!evaluation) return '–';

  if (evaluation.mate !== null && evaluation.mate !== undefined) {
    const sign = evaluation.mateWinner === 'w' ? '+' : '−';
    return `${sign}M${evaluation.mate}`;
  }

  const pawns = (evaluation.cp ?? 0) / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';

  return `${pawns > 0 ? '+' : '−'}${Math.abs(pawns).toFixed(1)}`;
}

export function moveToUci(move) {
  return `${move.from}${move.to}${move.promotion || ''}`;
}

export function uciToSan(fen, uci) {
  if (!uci || uci === '(none)') return null;

  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] || undefined,
    });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

/**
 * Turn the engine's UCI principal variation into verbose moves from `fen`.
 * Stops at the first move that cannot be played. Returns up to `limit` moves.
 */
export function bestLineFromPv(fen, pv, limit = 5) {
  if (!fen || !pv) return [];

  try {
    const chess = new Chess(fen);
    const moves = [];

    for (const uci of String(pv).trim().split(/\s+/).slice(0, limit)) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break;
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined,
      });
      if (!move) break;
      moves.push(move);
    }

    return moves;
  } catch {
    return [];
  }
}

/**
 * Plain-language reason why the engine's best move is better than the move played.
 * `before` is the evaluation of the position before the played move and
 * `bestMoveVerbose` is the first move of the best line.
 */
export function explainBestMove(move, before, bestMoveVerbose) {
  if (!move || !before || !bestMoveVerbose) return null;

  const side = move.color === 'w' ? 'White' : 'Black';
  const best = bestMoveVerbose.san;
  const movedName = PIECE_NAMES[move.promotion || move.piece] || 'piece';
  const capturedName = bestMoveVerbose.captured
    ? PIECE_NAMES[bestMoveVerbose.captured]
    : null;
  const pawns = evaluationToPawns(before, move.color);

  if (before.mate !== null && before.mate !== undefined && before.mateWinner === move.color) {
    const mateIn = before.mate;
    return `Best move: ${best}. It forces checkmate in ${mateIn} ${mateIn === 1 ? 'move' : 'moves'}.`;
  }

  let reason;
  if (best.endsWith('#')) {
    reason = 'It gives checkmate.';
  } else if (move.hanging && bestMoveVerbose.from === move.to) {
    reason = `It saves your ${movedName} from being taken.`;
  } else if (move.hanging) {
    reason = `It avoids losing your ${movedName}.`;
  } else if (capturedName) {
    reason = `It takes the ${capturedName}.`;
  } else if (best.endsWith('+')) {
    reason = 'It gives check.';
  } else if (bestMoveVerbose.san === 'O-O' || bestMoveVerbose.san === 'O-O-O') {
    reason = 'It moves your king to safety.';
  } else {
    reason = 'It improves your position.';
  }

  let outlook;
  if (pawns >= 2) {
    outlook = `It keeps a winning position for ${side}.`;
  } else if (pawns >= 0.7) {
    outlook = `It keeps a clear advantage for ${side}.`;
  } else if (pawns > -0.7) {
    outlook = 'It keeps the game about even.';
  } else if (pawns > -2) {
    outlook = 'It makes the best of a difficult position.';
  } else {
    outlook = 'It is the hardest move for your opponent to meet.';
  }

  return `Best move: ${best}. ${reason} ${outlook}`;
}

/** Find a legal capture of the piece that just moved. Used for coaching and sacrifices. */
export function findHangingCapture(move) {
  if (move.piece === 'k') return null;

  try {
    const chess = new Chess(move.after);
    const captures = chess
      .moves({ verbose: true })
      .filter((reply) => reply.to === move.to && reply.captured);
    if (!captures.length) return null;

    const worst = captures.reduce((best, reply) =>
      PIECE_VALUES[reply.captured] < PIECE_VALUES[best.captured] ? reply : best,
    );
    return { captured: worst.captured, by: worst.piece };
  } catch {
    return null;
  }
}

function isSacrifice(move, hanging) {
  if (!hanging || move.piece === 'k') return false;

  const movedValue = PIECE_VALUES[move.promotion || move.piece] ?? 0;
  const capturedValue = move.captured ? (PIECE_VALUES[move.captured] ?? 0) : 0;
  return capturedValue < movedValue;
}

/**
 * Classify one played move from the evaluations before and after it.
 * All classification thresholds use expected points lost (win-probability drop).
 */
export function classifyMove({ move, before, after, bestUci = null, bestSan = null }) {
  const whiteBefore = winProbability(before);
  const whiteAfter = winProbability(after);
  const moverIsWhite = move.color === 'w';
  const moverWinBefore = moverIsWhite ? whiteBefore : 100 - whiteBefore;
  const moverWinAfter = moverIsWhite ? whiteAfter : 100 - whiteAfter;
  const winDrop = Math.max(0, moverWinBefore - moverWinAfter);

  const accuracy = clamp(
    103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669,
    0,
    100,
  );

  const playedUci = moveToUci(move);
  const isTop = Boolean(bestUci) && playedUci === bestUci;
  const missedMate =
    before.mateWinner === move.color && after.mateWinner !== move.color;
  const hanging = findHangingCapture(move);
  const sacrifice = isSacrifice(move, hanging);

  // Brilliant: a sound sacrifice that is the engine's top move and keeps real winning chances.
  const brilliant =
    isTop &&
    sacrifice &&
    !missedMate &&
    winDrop < BEST_DROP &&
    moverWinBefore >= 30 &&
    moverWinBefore <= 95 &&
    moverWinAfter >= 45;

  let classification;
  if (missedMate) {
    classification = 'blunder';
  } else if (brilliant) {
    classification = 'brilliant';
  } else if (isTop || winDrop < BEST_DROP) {
    classification = 'best';
  } else if (winDrop < GOOD_DROP) {
    classification = 'good';
  } else if (winDrop < INACCURACY_DROP) {
    classification = 'inaccuracy';
  } else if (winDrop < MISTAKE_DROP) {
    classification = 'mistake';
  } else {
    classification = 'blunder';
  }

  const lossPawns = Math.max(
    0,
    evaluationToPawns(before, move.color) - evaluationToPawns(after, move.color),
  );

  return {
    ...move,
    before,
    after,
    bestUci,
    bestSan,
    classification,
    accuracy,
    winDrop,
    moverWinBefore,
    moverWinAfter,
    lossPawns,
    isTop,
    missedMate,
    hanging,
    sacrifice,
    isBrilliant: classification === 'brilliant',
  };
}

const emptyCounts = () =>
  Object.fromEntries(CLASSIFICATIONS.map((key) => [key, 0]));

function average(values) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Build the complete review report from parsed moves and per-position evaluations. */
export function buildReport({ parsed, evaluations, depth }) {
  if (!parsed?.moves?.length) {
    throw new Error('This PGN has no moves to analyze.');
  }
  if (evaluations.length !== parsed.positions.length) {
    throw new Error('The engine did not evaluate every position.');
  }

  const moves = parsed.moves.map((move, index) => {
    const before = evaluations[index];
    const after = evaluations[index + 1];
    const bestUci = before.bestMove && before.bestMove !== '(none)' ? before.bestMove : null;
    const bestSan = bestUci ? uciToSan(move.before, bestUci) : null;

    return classifyMove({ move, before, after, bestUci, bestSan });
  });

  const counts = { w: emptyCounts(), b: emptyCounts() };
  const accuracyValues = { w: [], b: [] };

  for (const move of moves) {
    counts[move.color][move.classification] += 1;
    accuracyValues[move.color].push(move.accuracy);
  }

  return {
    headers: parsed.headers,
    startFen: parsed.startFen,
    positions: parsed.positions,
    moves,
    evaluations,
    depth,
    accuracies: {
      w: average(accuracyValues.w),
      b: average(accuracyValues.b),
    },
    counts,
    result: parsed.headers.Result || '*',
  };
}

/**
 * Pointers for the player's worst moves: what went wrong and how to improve.
 * Returns at most `limit` moves, worst first. Empty when there is no bad move.
 */
export function reviewPointers(moves, { userColor = 'w', limit = 3 } = {}) {
  if (!Array.isArray(moves)) return [];

  return moves
    .map((move, index) => ({ move, index }))
    .filter(
      ({ move }) =>
        move.color === userColor && BAD_CLASSIFICATIONS.includes(move.classification),
    )
    .sort((a, b) => b.move.winDrop - a.move.winDrop)
    .slice(0, limit)
    .map(({ move, index }) => {
      const movedName = move.promotion
        ? PIECE_NAMES[move.promotion]
        : PIECE_NAMES[move.piece] || 'piece';
      const capturedName = move.captured ? PIECE_NAMES[move.captured] : null;
      const movedValue = PIECE_VALUES[move.promotion || move.piece] ?? 0;
      const capturedValue = move.captured ? (PIECE_VALUES[move.captured] ?? 0) : 0;
      const lostAdvantage = move.moverWinBefore >= 50 && move.moverWinAfter < 50;

      let wrong;
      let tip;

      if (move.missedMate) {
        wrong = 'You missed a forced mate.';
        tip = 'Look at all checks and captures before you choose a move.';
      } else if (move.hanging) {
        wrong =
          capturedName && movedValue > capturedValue
            ? `You took the ${capturedName} but let your ${movedName} be taken.`
            : `Your ${movedName} was left where it could be taken.`;
        tip = 'Before you move, check which of your pieces can be taken.';
      } else if (move.classification === 'inaccuracy') {
        wrong = 'You missed a stronger move.';
        tip = 'List two good moves and compare them before you choose.';
      } else if (lostAdvantage) {
        wrong = 'You lost your advantage with this move.';
        tip = 'When you are ahead, trade pieces and keep your king safe.';
      } else if (move.moverWinAfter <= 20) {
        wrong = 'This move puts you in a losing position.';
        tip = 'Slow down and check your opponent\u2019s threat first.';
      } else {
        wrong = 'You missed a much stronger move.';
        tip = 'Select the move to see the better move on the board.';
      }

      return {
        index,
        san: move.san,
        classification: move.classification,
        moveNumber: Math.floor(index / 2) + 1,
        suffix: index % 2 === 0 ? '.' : '\u2026',
        wrong,
        tip,
      };
    });
}

/**
 * One-sentence explanation for the selected move.
 * `userColor` is the side whose review this is; the other side is "Your opponent".
 */
export function coachNote(move, { userColor = 'w' } = {}) {
  if (!move) return null;

  const isYou = move.color === userColor;
  const subject = isYou ? 'You' : 'Your opponent';
  const possessive = isYou ? 'your' : 'their';
  const label = CLASS_LABELS[move.classification];
  const best = move.bestSan || 'the engine move';
  const movedName = move.promotion
    ? PIECE_NAMES[move.promotion]
    : PIECE_NAMES[move.piece] || 'piece';
  const capturedName = move.captured ? PIECE_NAMES[move.captured] : null;
  const isBadMove = BAD_CLASSIFICATIONS.includes(move.classification);
  const prefix = isBadMove
    ? `${label} (−${Math.max(0, move.lossPawns).toFixed(1)})`
    : label;
  const dropText = Math.max(0, move.winDrop).toFixed(1);

  let detail;

  switch (move.classification) {
    case 'brilliant':
      detail = move.hanging
        ? `${subject} found a sound sacrifice with ${move.san}. ${possessive === 'your' ? 'Your' : 'Their'} ${movedName} can be taken, but the move keeps real winning chances.`
        : `${subject} found a sound sacrifice with ${move.san}, keeping ${possessive} winning chances.`;
      break;
    case 'best':
      detail = `${subject} played the top engine move, ${move.san}. It keeps ${possessive} position strong.`;
      break;
    case 'good':
      detail = `${subject} played a good move, ${move.san}. It is close to the top engine choice, ${best}.`;
      break;
    default: {
      const movedValue = PIECE_VALUES[move.promotion || move.piece] ?? 0;
      const capturedValue = move.captured ? (PIECE_VALUES[move.captured] ?? 0) : 0;
      const gaveUpMore = movedValue > capturedValue;

      if (move.missedMate) {
        detail = `${subject} missed a forced mate; best move was ${best}.`;
      } else if (move.hanging && capturedName && gaveUpMore) {
        detail = `${subject} took the ${capturedName} but hung ${possessive} ${movedName}; best move was ${best}.`;
      } else if (move.hanging && !capturedName) {
        detail = `${subject} hung ${possessive} ${movedName}; best move was ${best}.`;
      } else if (move.classification === 'inaccuracy') {
        detail = `${subject} missed a more precise continuation and lost ${dropText}% winning chances; best move was ${best}.`;
      } else if (move.moverWinBefore >= 50 && move.moverWinAfter < 50) {
        detail = `${subject} let the advantage slip; best move was ${best}.`;
      } else if (move.moverWinBefore >= 80) {
        detail = `${subject} let a winning position slip and lost ${dropText}% winning chances; best move was ${best}.`;
      } else if (move.moverWinAfter <= 20) {
        detail = `${subject} walked into a losing position; best move was ${best}.`;
      } else {
        detail = `${subject} missed a much stronger continuation and lost ${dropText}% winning chances; best move was ${best}.`;
      }
      break;
    }
  }

  return `${prefix}: ${detail}`;
}
