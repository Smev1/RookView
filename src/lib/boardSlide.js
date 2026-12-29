// Helpers for sliding a piece between two positions without trusting the
// chessboard library's own animation.

const FILES = 'abcdefgh';

function parseBoard(fen) {
  if (typeof fen !== 'string') return null;
  const placement = fen.trim().split(/\s+/)[0];
  const rows = placement.split('/');
  if (rows.length !== 8) return null;

  const board = {};
  for (let row = 0; row < 8; row += 1) {
    let file = 0;
    for (const char of rows[row]) {
      if (/\d/.test(char)) {
        file += Number(char);
      } else {
        const color = char === char.toUpperCase() ? 'w' : 'b';
        const type = char.toUpperCase();
        if (!'KQRBNP'.includes(type) || file > 7) return null;
        board[`${FILES[file]}${8 - row}`] = `${color}${type}`;
        file += 1;
      }
    }
    if (file !== 8) return null;
  }
  return board;
}

/**
 * Compare two FEN positions and describe the pieces that moved.
 * Returns { moves: [{ from, to, code }], captured } for normal moves, captures,
 * castling, en passant and promotions. Returns null when the change is not a
 * small, clear move (for example a jump across many moves).
 */
export function diffBoardMoves(previousFen, nextFen) {
  if (!previousFen || !nextFen || previousFen === nextFen) return null;

  const previous = parseBoard(previousFen);
  const next = parseBoard(nextFen);
  if (!previous || !next) return null;

  const appeared = [];
  const vanished = [];

  for (const [square, code] of Object.entries(next)) {
    if (previous[square] !== code) appeared.push({ square, code });
  }
  for (const [square, code] of Object.entries(previous)) {
    if (next[square] !== code) vanished.push({ square, code });
  }

  // A normal move has one new piece; castling has two. More means a jump.
  if (appeared.length === 0 || appeared.length > 2) return null;

  const unmatched = [...vanished];
  const moves = [];

  for (const piece of appeared) {
    let index = unmatched.findIndex((item) => item.code === piece.code);

    // A promotion appears as a new piece type. Find the pawn that left.
    if (index === -1 && piece.code[1] !== 'P') {
      index = unmatched.findIndex((item) => item.code === `${piece.code[0]}P`);
    }

    if (index === -1) return null;

    const source = unmatched[index];
    unmatched.splice(index, 1);
    moves.push({ from: source.square, to: piece.square, code: piece.code });
  }

  if (moves.length === 0 || moves.length > 2) return null;

  // Leftover vanished pieces were captured. A normal move has one; en passant
  // also adds the captured pawn. More than two means this is not a simple move.
  if (unmatched.length > 2) return null;

  return { moves, captured: unmatched.length > 0 };
}

/** Grid cell of a square, where row 0 is the top of the board. */
export function squareToBoardPosition(square, orientation = 'w') {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  if (file < 0 || !Number.isFinite(rank) || rank < 1 || rank > 8) return null;

  if (orientation === 'b') {
    return { col: 7 - file, row: rank - 1 };
  }
  return { col: file, row: 8 - rank };
}
