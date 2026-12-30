import { useCallback, useEffect, useMemo, useState } from 'react';
import { Chessboard, defaultArrowOptions, defaultPieces } from 'react-chessboard';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FlipHorizontal2,
  Pause,
  Play,
  Undo2,
} from 'lucide-react';
import { winProbability } from '../lib/analysis.js';
import { diffBoardMoves, squareToBoardPosition } from '../lib/boardSlide.js';
import { CLASS_UI } from '../lib/classUi.js';
import {
  BOARD_DARK,
  BOARD_LIGHT,
  BOARD_NOTATION,
} from '../lib/boardTheme.js';
import { playPieceMoveSound } from '../lib/sound.js';

const BOARD_ID = 'review-board';
const SLIDE_DURATION_MS = 190;
const EMPTY_ARROWS = [];

const CAPTURED_GLYPHS = {
  // Pieces captured by White are Black pieces (filled glyphs).
  w: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
  // Pieces captured by Black are White pieces (outline glyphs).
  b: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
};
const CAPTURE_ORDER = { q: 5, r: 4, b: 3, n: 2, p: 1 };

/** Thin two-tone evaluation bar beside the board. */
export function EvalBar({ evaluation, exploring }) {
  const hasEval = !exploring && Boolean(evaluation);
  const whiteProbability = hasEval ? winProbability(evaluation) : 50;
  const title = hasEval
    ? `White ${whiteProbability.toFixed(0)}% · Black ${(100 - whiteProbability).toFixed(0)}%`
    : exploring
      ? 'Exploring a variation. Return to the game to see the engine evaluation.'
      : 'Evaluation appears after the game is analyzed.';

  return (
    <div
      role="img"
      aria-label={title}
      title={title}
      className="relative min-h-[120px] w-4 shrink-0 self-stretch overflow-hidden rounded-[2px] border border-black/50 bg-[#1f1e1c]"
    >
      <div
        className="absolute inset-x-0 bottom-0 bg-[#f4f4f0] transition-[height] duration-500 ease-out"
        style={{ height: `${whiteProbability}%` }}
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 top-1/2 h-px bg-black/20" aria-hidden="true" />
    </div>
  );
}

/** One player strip above or below the board: avatar, name, rating, captures and clock. */
export function PlayerBar({ player, clockLabel = '' }) {
  const sortedCaptured = useMemo(
    () => [...player.captured].sort((a, b) => (CAPTURE_ORDER[b] ?? 0) - (CAPTURE_ORDER[a] ?? 0)),
    [player.captured],
  );
  const glyphs = CAPTURED_GLYPHS[player.color];
  const isWhite = player.color === 'w';
  const glyphClass = isWhite ? 'text-white/40' : 'text-white/75';
  const initial = (player.name || '?').slice(0, 1).toUpperCase();

  return (
    <div className="flex h-12 items-center justify-between gap-3 px-0.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
            player.isYou
              ? 'bg-green text-[#16220c]'
              : 'bg-[#4a4642] text-white/80 ring-1 ring-white/10'
          }`}
        >
          {initial}
        </span>
        <span className="truncate text-sm font-semibold text-white" title={player.name}>
          {player.name}
        </span>
        <span className="shrink-0 text-xs font-medium text-white/40">
          {player.rating ?? 'Unrated'}
        </span>
        {player.isYou ? (
          <span className="hidden shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-white/60 sm:inline">
            You
          </span>
        ) : null}
        {player.isTurn ? (
          <span
            className="relative flex size-2 shrink-0"
            title="To move"
            aria-label="To move"
            role="status"
          >
            <span
              className="absolute inline-flex size-full animate-ping rounded-full bg-green opacity-60"
              aria-hidden="true"
            />
            <span className="relative inline-flex size-2 rounded-full bg-green" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {sortedCaptured.length > 0 ? (
          <span
            className="flex items-center -space-x-1.5 text-[15px] leading-none"
            aria-label={`${player.name} captured ${sortedCaptured.length} ${
              sortedCaptured.length === 1 ? 'piece' : 'pieces'
            }`}
          >
            {sortedCaptured.map((piece, index) => (
              <span key={`${piece}-${index}`} className={glyphClass} aria-hidden="true">
                {glyphs[piece] || ''}
              </span>
            ))}
          </span>
        ) : null}
        {player.materialDiff > 0 ? (
          <span className="font-mono text-[11px] font-semibold text-[#a3d670]">
            +{player.materialDiff}
          </span>
        ) : null}
        {clockLabel ? (
          <span className="rounded bg-well px-2.5 py-1 font-mono text-xs font-semibold text-white/85 ring-1 ring-white/[0.06]">
            {clockLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function NavControls({
  ready,
  currentPly,
  totalPlies,
  isPlaying,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onTogglePlay,
  onFlip,
  flipped,
  variation,
}) {
  const atStart = currentPly <= 0 && !variation;
  const atEnd = currentPly >= totalPlies && !variation;

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onFirst}
          disabled={!ready || atStart}
          aria-label="First move"
          title="First move (Home)"
          className="icon-button"
        >
          <ChevronsLeft size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onPrev}
          disabled={!ready || atStart}
          aria-label="Previous move"
          title="Previous move (←)"
          className="icon-button"
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!ready}
          aria-label={isPlaying ? 'Pause auto-replay' : 'Start auto-replay'}
          title={isPlaying ? 'Pause auto-replay (Space)' : 'Auto-replay (Space)'}
          className="btn-green h-9 px-3.5 text-[13px]"
        >
          {isPlaying ? (
            <Pause size={13} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={13} fill="currentColor" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Replay'}</span>
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!ready || atEnd}
          aria-label="Next move"
          title="Next move (→)"
          className="icon-button"
        >
          <ChevronRight size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onLast}
          disabled={!ready || atEnd}
          aria-label="Last move"
          title="Last move (End)"
          className="icon-button"
        >
          <ChevronsRight size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden rounded bg-well px-2.5 py-1.5 font-mono text-[11px] font-medium text-white/55 md:inline-flex">
          {Math.min(currentPly, totalPlies)} / {totalPlies}
        </span>
        <button
          type="button"
          onClick={onFlip}
          disabled={!ready}
          aria-pressed={flipped}
          aria-label="Flip board"
          title="Flip board (F)"
          className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-not-allowed disabled:opacity-35 ${
            flipped
              ? 'bg-green text-white hover:bg-green-bright'
              : 'bg-[#3a3734] text-white/70 hover:bg-[#47433f] hover:text-white'
          }`}
        >
          <FlipHorizontal2 size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Flip</span>
        </button>
      </div>
    </div>
  );
}

/**
 * The board column: player strips, two-tone evaluation bar, interactive board
 * with arrows and square highlights, variation notice and navigation controls.
 */
export function BoardStage({
  topPlayer,
  bottomPlayer,
  fen,
  orientation,
  squareStyles,
  arrows = EMPTY_ARROWS,
  allowDragging,
  onPieceDrop,
  evaluation,
  exploring,
  currentPly,
  totalPlies,
  isPlaying,
  ready,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onTogglePlay,
  onFlip,
  flipped,
  variation,
  onExitVariation,
  moveBadge = null,
  clockLabel = '',
}) {
  const [shownFen, setShownFen] = useState(fen);
  const [shownOrientation, setShownOrientation] = useState(orientation);
  const [skipNextSlide, setSkipNextSlide] = useState(false);
  const [slide, setSlide] = useState(null);

  // The library expects 'white' / 'black'. Our state uses 'w' / 'b'.
  // Mapping this here is what lets the board and the player strips flip together.
  const boardOrientation = orientation === 'b' ? 'black' : 'white';

  const handlePieceDrop = useCallback(
    (args) => {
      if (!onPieceDrop) return false;
      const accepted = onPieceDrop(args);
      if (!accepted) return false;

      // The drag already moved the piece on screen. Skip the slide, but play the sound.
      setSkipNextSlide(true);
      playPieceMoveSound();
      return true;
    },
    [onPieceDrop],
  );

  // Build the slide during render when the position changes. This hides the
  // destination piece from the first frame, so it never flashes at the target
  // before the ghost starts moving.
  if (fen !== shownFen || orientation !== shownOrientation) {
    const orientationChanged = orientation !== shownOrientation;
    setShownFen(fen);
    setShownOrientation(orientation);

    if (orientationChanged || skipNextSlide || !shownFen || !fen) {
      // A flip changes the layout, not the position. Drop any slide in progress.
      setSlide(null);
      if (skipNextSlide) setSkipNextSlide(false);
    } else {
      const diff = diffBoardMoves(shownFen, fen);
      if (!diff) {
        setSlide(null);
      } else {
        const pieces = diff.moves.map((move) => {
          const from = squareToBoardPosition(move.from, orientation);
          const to = squareToBoardPosition(move.to, orientation);
          return {
            ...move,
            fromCol: from.col,
            fromRow: from.row,
            dx: to.col - from.col,
            dy: to.row - from.row,
          };
        });
        setSlide({ fen, pieces, capture: diff.captured });
      }
    }
  }

  // Play the sound when a slide starts, and remove the ghost when it finishes.
  useEffect(() => {
    if (!slide) return undefined;

    playPieceMoveSound({ capture: slide.capture });
    const timer = window.setTimeout(() => {
      setSlide((prev) => (prev === slide ? null : prev));
    }, SLIDE_DURATION_MS + 40);

    return () => window.clearTimeout(timer);
  }, [slide]);

  const boardOptions = useMemo(
    () => ({
      id: BOARD_ID,
      position: fen,
      boardOrientation,
      allowDragging,
      allowDragOffBoard: false,
      allowDrawingArrows: true,
      showNotation: true,
      // The library's own animation can drift pieces off square. The real board
      // snaps to the new position, and our overlay slides a ghost piece on top.
      showAnimations: false,
      arrows,
      arrowOptions: {
        ...defaultArrowOptions,
        opacity: 0.94,
        arrowWidthDenominator: 4.5,
        arrowStartOffset: 0.32,
      },
      squareStyles,
      onPieceDrop: handlePieceDrop,
      darkSquareStyle: { backgroundColor: BOARD_DARK },
      lightSquareStyle: { backgroundColor: BOARD_LIGHT },
      ...BOARD_NOTATION,
    }),
    [
      fen,
      boardOrientation,
      allowDragging,
      arrows,
      squareStyles,
      handlePieceDrop,
    ],
  );

  return (
    <div className="mx-auto w-full max-w-[720px] xl:max-w-none">
      <PlayerBar player={topPlayer} clockLabel={clockLabel} />

      <div className="flex items-stretch gap-2 sm:gap-2.5">
        <EvalBar evaluation={evaluation} exploring={exploring} />
        <div className="relative aspect-square min-w-0 flex-1 overflow-hidden rounded-[3px] border-2 border-[#1b1a18] bg-[#1b1a18]">
          <Chessboard options={boardOptions} />
          {moveBadge
            ? (() => {
                const pos = squareToBoardPosition(moveBadge.square, orientation);
                const ui = CLASS_UI[moveBadge.classification];
                if (!pos || !ui) return null;
                const BadgeIcon = ui.Icon;

                return (
                  <span
                    role="img"
                    aria-label={`${ui.label} move`}
                    className="pointer-events-none absolute z-30 flex items-center justify-center rounded-full"
                    style={{
                      left: `${(pos.col + 1) * 12.5 - 4.6}%`,
                      top: `${pos.row * 12.5 + 0.5}%`,
                      width: '4.1%',
                      height: '4.1%',
                      backgroundColor: ui.hex,
                      boxShadow: '0 0 0 1px rgba(0,0,0,0.35), 0 1px 3px rgba(0,0,0,0.35)',
                    }}
                  >
                    <BadgeIcon
                      className="h-[70%] w-[70%] text-white"
                      strokeWidth={2.8}
                      aria-hidden="true"
                    />
                  </span>
                );
              })()
            : null}
          {slide ? (
            <>
              <style>
                {slide.pieces
                  .map(
                    (piece) =>
                      `#${BOARD_ID}-square-${piece.to} [data-piece]{visibility:hidden;}`,
                  )
                  .join('\n')}
              </style>
              <div
                className="pointer-events-none absolute inset-0 z-20"
                aria-hidden="true"
              >
                {slide.pieces.map((piece, index) => {
                  const PieceSvg = defaultPieces[piece.code];
                  if (!PieceSvg) return null;

                  return (
                    <span
                      key={`${slide.fen}-${piece.from}-${piece.to}-${index}`}
                      data-slide-piece={piece.code}
                      className="absolute left-0 top-0 block"
                      style={{
                        width: '12.5%',
                        height: '12.5%',
                        '--slide-from-x': `${piece.fromCol * 100}%`,
                        '--slide-from-y': `${piece.fromRow * 100}%`,
                        '--slide-dx': `${piece.dx * 100}%`,
                        '--slide-dy': `${piece.dy * 100}%`,
                        animation: `piece-slide ${SLIDE_DURATION_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1) both`,
                        willChange: 'transform',
                      }}
                    >
                      <PieceSvg />
                    </span>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>

      <PlayerBar player={bottomPlayer} clockLabel={clockLabel} />

      {variation ? (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-green/35 bg-[#22301b] px-3 py-2">
          <p className="min-w-0 truncate text-xs font-medium text-[#b7dd8c]">
            <span className="font-bold">{variation.label || 'Exploring'}</span>{' '}
            <span className="font-mono">{variation.moves.map((move) => move.san).join(' ')}</span>
          </p>
          <button
            type="button"
            onClick={onExitVariation}
            className="btn-stone h-8 shrink-0 px-2.5 text-[11px]"
          >
            <Undo2 size={12} aria-hidden="true" />
            Back to game
          </button>
        </div>
      ) : null}

      <NavControls
        ready={ready}
        currentPly={currentPly}
        totalPlies={totalPlies}
        isPlaying={isPlaying}
        onFirst={onFirst}
        onPrev={onPrev}
        onNext={onNext}
        onLast={onLast}
        onTogglePlay={onTogglePlay}
        onFlip={onFlip}
        flipped={flipped}
        variation={variation}
      />

      <p className="mt-2.5 hidden text-center text-[11px] text-white/30 sm:block">
        Arrow keys step · Drag a piece for a variation · Right-click to draw arrows
      </p>
    </div>
  );
}
