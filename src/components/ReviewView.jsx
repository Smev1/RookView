import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import {
  BAD_CLASSIFICATIONS,
  PIECE_VALUES,
  bestLineFromPv,
  coachNote,
  explainBestMove,
  moveToUci,
  parseGame,
} from '../lib/analysis.js';
import { analyzeGame } from '../lib/engine.js';
import { BoardStage } from './BoardStage.jsx';
import { GameReviewPanel } from './GameReviewPanel.jsx';
import { MoveList } from './MoveList.jsx';

const REPLAY_INTERVAL_MS = 850;
// Best line: the best move plus the engine's next few replies.
const BEST_LINE_PLIES = 5;
const BEST_LINE_STEP_MS = 650;

const HIGHLIGHT_PLAYED =
  'linear-gradient(rgba(255, 213, 79, 0.55), rgba(255, 213, 79, 0.55))';
const HIGHLIGHT_CHECK =
  'radial-gradient(circle, rgba(229, 72, 77, 1) 0%, rgba(229, 72, 77, 0.5) 44%, rgba(229, 72, 77, 0) 72%)';

/**
 * The full review workspace for one game: local Stockfish analysis, board column
 * and the Game Review rail. A new game remounts this component and resets state.
 */
export function ReviewView({ game, depth, onBack, keyboardDisabled = false }) {
  // The depth selected when this game opens is the starting depth. Changing the header
  // setting afterwards only affects the next review (through the Review Again button).
  const [initialDepth] = useState(depth);
  const userColor = game.userColor === 'b' ? 'b' : 'w';

  const parsedResult = useMemo(() => {
    try {
      return { parsed: parseGame(game.pgn), error: null };
    } catch (error) {
      return { parsed: null, error: error?.message || 'This PGN could not be read.' };
    }
  }, [game.pgn]);
  const parsed = parsedResult.parsed;

  const [report, setReport] = useState(null);
  const [analysisState, setAnalysisState] = useState({
    status: 'loading',
    phase: 'loading',
    completed: 0,
    total: parsed?.positions.length ?? 0,
    depth: initialDepth,
    error: null,
  });
  const [currentPly, setCurrentPly] = useState(0);
  const [orientation, setOrientation] = useState(userColor);
  const [isPlaying, setIsPlaying] = useState(false);
  const [variation, setVariation] = useState(null);
  const abortRef = useRef(null);

  const startAnalysis = useCallback(
    (targetDepth) => {
      abortRef.current?.abort();
      if (!parsed) return;

      const controller = new AbortController();
      abortRef.current = controller;

      setReport(null);
      setIsPlaying(false);
      setVariation(null);
      setCurrentPly(0);
      setAnalysisState({
        status: 'loading',
        phase: 'loading',
        completed: 0,
        total: parsed.positions.length,
        depth: targetDepth,
        error: null,
      });

      analyzeGame({
        parsed,
        depth: targetDepth,
        signal: controller.signal,
        onProgress: (progress) => {
          if (controller.signal.aborted) return;
          setAnalysisState((prev) => ({
            ...prev,
            status: 'loading',
            phase: progress.phase,
            completed: progress.completed,
            total: progress.total,
            depth: progress.depth,
            error: null,
          }));
        },
      })
        .then((result) => {
          if (controller.signal.aborted) return;
          setReport(result);
          setAnalysisState((prev) => ({
            ...prev,
            status: 'done',
            phase: 'done',
            completed: result.positions.length,
            total: result.positions.length,
            depth: result.depth,
            error: null,
          }));
        })
        .catch((error) => {
          if (controller.signal.aborted || error?.name === 'AbortError') return;
          setAnalysisState((prev) => ({
            ...prev,
            status: 'error',
            error: error?.message || 'The analysis could not finish. Try again.',
          }));
        });
    },
    [parsed],
  );

  useEffect(() => {
    if (!parsed) return undefined;

    // Defer the start by one task so the first paint can show the board and rail.
    const timer = window.setTimeout(() => startAnalysis(initialDepth), 0);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [parsed, startAnalysis, initialDepth]);

  const handleRetry = useCallback(() => {
    startAnalysis(depth);
  }, [startAnalysis, depth]);

  const totalPlies = report ? report.moves.length : 0;
  const ready = Boolean(report);

  // Auto-replay advances one half-move at a time and stops at the final position.
  useEffect(() => {
    if (!isPlaying || !report) return undefined;

    const timer = window.setTimeout(() => {
      const nextPly = currentPly + 1;
      if (nextPly >= report.moves.length) {
        setCurrentPly(report.moves.length);
        setIsPlaying(false);
      } else {
        setCurrentPly(nextPly);
      }
    }, REPLAY_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [isPlaying, report, currentPly]);

  const goToPly = useCallback(
    (ply) => {
      if (!report) return;
      const nextPly = Math.max(0, Math.min(report.moves.length, ply));
      setIsPlaying(false);
      setVariation(null);
      setCurrentPly(nextPly);
    },
    [report],
  );

  // Play out the rest of the best line one move at a time.
  useEffect(() => {
    const queue = variation?.queue;
    if (!queue?.length) return undefined;

    const timer = window.setTimeout(() => {
      setVariation((prev) => {
        if (!prev || prev.queue !== queue) return prev;
        const [next, ...rest] = prev.queue;
        return { ...prev, moves: [...prev.moves, next], fen: next.after, queue: rest };
      });
    }, BEST_LINE_STEP_MS);

    return () => window.clearTimeout(timer);
  }, [variation]);

  const togglePlay = useCallback(() => {
    if (!report) return;

    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    setVariation(null);
    if (currentPly >= report.moves.length) setCurrentPly(0);
    setIsPlaying(true);
  }, [report, isPlaying, currentPly]);

  const handleFlip = useCallback(() => {
    setOrientation((prev) => (prev === 'w' ? 'b' : 'w'));
  }, []);

  // Keyboard navigation: arrows and Home/End step through moves, Space replays, F flips.
  useEffect(() => {
    if (!report || keyboardDisabled) return undefined;

    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

      const target = event.target;
      const element = target instanceof Element ? target : null;
      if (element?.closest('input, textarea, select, [contenteditable="true"]')) return;

      const onButton = Boolean(element?.closest('button, a, [role="button"]'));

      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowUp':
          event.preventDefault();
          goToPly(currentPly - 1);
          break;
        case 'ArrowRight':
        case 'ArrowDown':
          event.preventDefault();
          goToPly(currentPly + 1);
          break;
        case 'Home':
          event.preventDefault();
          goToPly(0);
          break;
        case 'End':
          event.preventDefault();
          goToPly(report.moves.length);
          break;
        case ' ':
          if (onButton) return;
          event.preventDefault();
          togglePlay();
          break;
        case 'f':
        case 'F':
          if (onButton) return;
          event.preventDefault();
          handleFlip();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [report, keyboardDisabled, currentPly, goToPly, togglePlay, handleFlip]);

  const selectedIndex = report ? currentPly - 1 : -1;
  const selectedMove = selectedIndex >= 0 ? report.moves[selectedIndex] : null;
  const exploring = Boolean(variation);

  const baseFen = report ? report.positions[currentPly] : parsed?.startFen;
  const displayFen = variation ? variation.fen : baseFen;

  const capturedMoves = useMemo(() => {
    if (!report) return [];
    if (!variation) return report.moves.slice(0, currentPly);
    return [...report.moves.slice(0, variation.startPly), ...variation.moves];
  }, [report, currentPly, variation]);

  const capturedInfo = useMemo(() => {
    const byWhite = [];
    const byBlack = [];

    for (const move of capturedMoves) {
      if (!move.captured) continue;
      if (move.color === 'w') byWhite.push(move.captured);
      else byBlack.push(move.captured);
    }

    const whiteMaterial = byWhite.reduce((sum, piece) => sum + (PIECE_VALUES[piece] ?? 0), 0);
    const blackMaterial = byBlack.reduce((sum, piece) => sum + (PIECE_VALUES[piece] ?? 0), 0);

    return { byWhite, byBlack, whiteMaterial, blackMaterial };
  }, [capturedMoves]);

  const sideToMove = useMemo(() => {
    if (!displayFen) return null;
    const turn = displayFen.split(' ')[1] === 'b' ? 'b' : 'w';
    const gameOver = ready && !variation && currentPly >= totalPlies;
    return gameOver ? null : turn;
  }, [displayFen, ready, variation, currentPly, totalPlies]);

  const players = useMemo(() => {
    const white = {
      color: 'w',
      name: game.white.username,
      rating: game.white.rating,
      isYou: userColor === 'w',
      captured: capturedInfo.byWhite,
      materialDiff: capturedInfo.whiteMaterial - capturedInfo.blackMaterial,
      isTurn: sideToMove === 'w',
    };
    const black = {
      color: 'b',
      name: game.black.username,
      rating: game.black.rating,
      isYou: userColor === 'b',
      captured: capturedInfo.byBlack,
      materialDiff: capturedInfo.blackMaterial - capturedInfo.whiteMaterial,
      isTurn: sideToMove === 'b',
    };
    return { w: white, b: black };
  }, [game.white, game.black, userColor, capturedInfo, sideToMove]);

  const topPlayer = orientation === 'w' ? players.b : players.w;
  const bottomPlayer = orientation === 'w' ? players.w : players.b;

  const squareStyles = useMemo(() => {
    const styles = {};

    if (variation) {
      const lastMove = variation.moves[variation.moves.length - 1];
      if (lastMove) {
        styles[lastMove.from] = { backgroundImage: HIGHLIGHT_PLAYED };
        styles[lastMove.to] = { backgroundImage: HIGHLIGHT_PLAYED };
      }
    } else if (selectedMove) {
      styles[selectedMove.from] = { backgroundImage: HIGHLIGHT_PLAYED };
      styles[selectedMove.to] = { backgroundImage: HIGHLIGHT_PLAYED };
    }

    if (displayFen) {
      try {
        const chess = new Chess(displayFen);
        if (chess.inCheck()) {
          for (const row of chess.board()) {
            for (const square of row) {
              if (square && square.type === 'k' && square.color === chess.turn()) {
                styles[square.square] = {
                  ...styles[square.square],
                  backgroundImage: HIGHLIGHT_CHECK,
                };
              }
            }
          }
        }
      } catch {
        // Ignore highlight errors for unusual positions.
      }
    }

    return styles;
  }, [variation, selectedMove, displayFen]);

  // A Best Move button replaces the old blue arrow. It is offered for the user's
  // bad moves, where the engine found a clearly better move.
  const canShowBestMove = Boolean(
    report &&
      selectedMove &&
      !variation &&
      BAD_CLASSIFICATIONS.includes(selectedMove.classification) &&
      selectedMove.bestUci &&
      selectedMove.bestUci !== moveToUci(selectedMove),
  );

  const bestLine = useMemo(() => {
    if (!canShowBestMove) return null;
    const before = report.evaluations[selectedIndex];
    if (!before?.bestMove) return null;
    const pv =
      before.pv && before.pv.split(/\s+/)[0] === before.bestMove
        ? before.pv
        : before.bestMove;
    return bestLineFromPv(report.positions[selectedIndex], pv, BEST_LINE_PLIES);
  }, [canShowBestMove, report, selectedIndex]);

  const showBestMove = Boolean(bestLine?.length);
  const showExplainBest = Boolean(variation?.best && !variation.explanation);
  const moveBadge =
    !variation && selectedMove
      ? { square: selectedMove.to, classification: selectedMove.classification }
      : null;

  const handleShowBestMove = useCallback(() => {
    if (!bestLine?.length) return;
    setIsPlaying(false);
    setVariation({
      label: 'Best line',
      fen: bestLine[0].after,
      moves: [bestLine[0]],
      startPly: selectedIndex,
      best: true,
      line: bestLine,
      explanation: null,
      queue: [],
    });
  }, [bestLine, selectedIndex]);

  const handleExplainBestMove = useCallback(() => {
    if (!variation?.best || variation.explanation || !report) return;
    const index = variation.startPly;
    setVariation((prev) =>
      prev?.best
        ? {
            ...prev,
            explanation: explainBestMove(
              report.moves[index],
              report.evaluations[index],
              prev.line[0],
            ),
            queue: prev.line.slice(1),
          }
        : prev,
    );
  }, [variation, report]);

  const handleExitVariation = useCallback(() => {
    setVariation(null);
  }, []);

  const handlePieceDrop = useCallback(
    ({ sourceSquare, targetSquare }) => {
      if (!report || !targetSquare || !displayFen) return false;

      try {
        const chess = new Chess(displayFen);
        const move = chess.move({
          from: sourceSquare,
          to: targetSquare,
          promotion: 'q',
        });
        if (!move) return false;

        setVariation((prev) => ({
          fen: chess.fen(),
          moves: [...(prev?.moves || []), move],
          startPly: prev?.startPly ?? currentPly,
        }));
        setIsPlaying(false);
        return true;
      } catch {
        return false;
      }
    },
    [report, displayFen, currentPly],
  );

  if (parsedResult.error) {
    return (
      <div className="min-w-0 lg:col-span-2">
        <div className="flex max-w-2xl flex-col items-start rounded-lg border border-white/[0.06] bg-panel p-6 sm:p-8">
          <span className="grid size-10 place-items-center rounded-md bg-[#fa412d]/15 text-[#ff9385]">
            <AlertTriangle size={19} aria-hidden="true" />
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#ff9385]">
            Game could not be read
          </p>
          <h1 className="mt-2 font-display text-[1.8rem] font-bold leading-tight tracking-[-0.02em] text-white">
            We could not analyze this game.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/55">
            {parsedResult.error}
          </p>
          <button type="button" onClick={onBack} className="btn-stone mt-6">
            <ArrowLeft size={14} aria-hidden="true" />
            Back to games
          </button>
        </div>
      </div>
    );
  }

  const loading = analysisState.status === 'loading';
  const showError = !report && analysisState.status === 'error';
  const percent =
    analysisState.total > 0
      ? Math.min(100, Math.round((analysisState.completed / analysisState.total) * 100))
      : 0;

  let panelCoach;
  if (showError) {
    panelCoach = analysisState.error || 'The review stopped before the end. Start it again when you are ready.';
  } else if (!report) {
    panelCoach = 'Coach is preparing a fresh review of your game…';
  } else if (exploring) {
    panelCoach = variation.explanation
      ? variation.explanation
      : variation.best
        ? `Best move: ${variation.moves[0]?.san}. Choose Explain it to see the line and why it is best.`
        : 'Exploring a variation. Drag pieces to keep trying moves, or choose Back to game to see the engine notes again.';
  } else if (!selectedMove) {
    panelCoach =
      'Starting position. Press the right arrow or choose Replay to step through the game.';
  } else {
    panelCoach = coachNote(selectedMove, { userColor });
  }

  const progress = loading
    ? {
        percent,
        label:
          analysisState.phase === 'loading'
            ? 'Loading Stockfish 19 Lite…'
            : `Position ${analysisState.completed} of ${analysisState.total} evaluated`,
      }
    : null;

  const actionLabel = loading ? 'Reviewing…' : report ? 'Review Again' : 'Start Review';
  const clockLabel = game.timeControlLabel || game.timeClass || '';

  return (
    <>
      <section
        className="min-w-0 lg:col-start-1 lg:row-start-1"
        aria-label="Board and controls"
      >
        <h1 className="sr-only">
          {game.white.username} vs {game.black.username}, {game.dateLabel}, {game.timeClass}
        </h1>

        <BoardStage
          topPlayer={topPlayer}
          bottomPlayer={bottomPlayer}
          fen={displayFen}
          orientation={orientation}
          squareStyles={squareStyles}
          allowDragging={ready}
          onPieceDrop={handlePieceDrop}
          evaluation={report ? report.evaluations[currentPly] : null}
          exploring={exploring}
          currentPly={currentPly}
          totalPlies={totalPlies}
          isPlaying={isPlaying}
          ready={ready}
          onFirst={() => goToPly(0)}
          onPrev={() => goToPly(currentPly - 1)}
          onNext={() => goToPly(currentPly + 1)}
          onLast={() => goToPly(totalPlies)}
          onTogglePlay={togglePlay}
          onFlip={handleFlip}
          flipped={orientation !== userColor}
          variation={variation}
          onExitVariation={handleExitVariation}
          moveBadge={moveBadge}
          clockLabel={clockLabel}
        />
      </section>

      <aside
        className="rail-sticky min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        aria-label="Analysis dashboard"
      >
        <GameReviewPanel
          game={game}
          report={report}
          currentPly={currentPly}
          onSelectPly={report ? goToPly : undefined}
          coachText={panelCoach}
          depth={depth}
          progress={progress}
          actionLabel={actionLabel}
          onAction={handleRetry}
          actionBusy={loading}
          actionDisabled={loading}
          showBestMove={showBestMove}
          onShowBestMove={handleShowBestMove}
          showExplainBest={showExplainBest}
          onExplainBestMove={handleExplainBestMove}
        />
      </aside>

      {report ? (
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <MoveList
            moves={report.moves}
            selectedIndex={selectedIndex}
            onSelectMove={(index) => goToPly(index + 1)}
          />
        </div>
      ) : null}
    </>
  );
}
