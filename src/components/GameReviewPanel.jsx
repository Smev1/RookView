import { Award, Lightbulb, LoaderCircle, Sparkles } from 'lucide-react';
import { CLASSIFICATIONS, estimateGameRating, reviewPointers } from '../lib/analysis.js';
import { CLASS_UI } from '../lib/classUi.js';
import { CoachAvatar } from './CoachAvatar.jsx';
import { EvalGraph } from './EvalGraph.jsx';

const RATING_HINT =
  'Local Elo estimate from both ratings, both accuracies, and the result. Not an official rating.';

/** Convert a game result into 1 (win), 0.5 (draw) or 0 (loss) for one color. */
function resultScore(result, headerResult, color) {
  if (result === 'win') return 1;
  if (result === 'loss') return 0;
  if (result === 'draw') return 0.5;

  const label = String(headerResult ?? '').trim();
  if (label === '1-0') return color === 'w' ? 1 : 0;
  if (label === '0-1') return color === 'w' ? 0 : 1;
  if (label === '1/2-1/2' || label === '½–½') return 0.5;
  return 0.5;
}

function formatAccuracy(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  if (value >= 99.95) return '100%';
  return `${value.toFixed(1)}%`;
}

function emptyCounts() {
  return Object.fromEntries(CLASSIFICATIONS.map((type) => [type, 0]));
}

const PLACEHOLDER_COUNTS = { w: emptyCounts(), b: emptyCounts() };

function AccuracyColumn({ color, name, accuracy }) {
  const isWhite = color === 'w';
  const initial = (name || (isWhite ? 'White' : 'Black')).slice(0, 1).toUpperCase();
  const shown = formatAccuracy(accuracy);

  return (
    <div className="min-w-0 text-center">
      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/40">
        {isWhite ? 'White' : 'Black'}
      </p>
      <span
        aria-hidden="true"
        className={`mx-auto mt-2 grid size-7 place-items-center rounded-[5px] font-display text-[12px] font-bold ${
          isWhite
            ? 'bg-[#f1f0ec] text-[#262421]'
            : 'bg-[#44413c] text-white ring-1 ring-white/10'
        }`}
      >
        {initial}
      </span>
      <p
        className={`mt-1.5 text-[23px] font-bold leading-none tracking-[-0.02em] ${
          accuracy === null || accuracy === undefined ? 'text-white/35' : 'text-white'
        }`}
      >
        {shown}
      </p>
      <p
        className="mt-1.5 h-4 truncate text-[11px] font-medium text-white/40"
        title={name || undefined}
      >
        {name || '\u00A0'}
      </p>
    </div>
  );
}

function PointersSection({ report, userColor, onSelectPly }) {
  const pointers = report
    ? reviewPointers(report.moves, { userColor })
    : [];

  return (
    <section aria-label="What to fix" className="border-t border-white/[0.07] px-4 py-3.5">
      <h3 className="text-[13px] font-bold text-white/90">What to fix</h3>
      <p className="mt-0.5 text-[11px] text-white/40">
        Pointers from your moves. Select one to see it on the board.
      </p>
      {pointers.length ? (
        <ul className="mt-2.5 space-y-2">
          {pointers.map((pointer) => {
            const ui = CLASS_UI[pointer.classification];
            return (
              <li key={pointer.index}>
                <button
                  type="button"
                  onClick={onSelectPly ? () => onSelectPly(pointer.index + 1) : undefined}
                  disabled={!onSelectPly}
                  className="w-full rounded-md bg-white/[0.045] px-2.5 py-2 text-left ring-1 ring-white/[0.04] transition-colors duration-100 hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <span className="flex items-center gap-1.5 text-xs">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: ui.hex }}
                      aria-hidden="true"
                    />
                    <span className="font-mono font-semibold text-white/85">
                      {pointer.moveNumber}
                      {pointer.suffix} {pointer.san}
                    </span>
                    <span className="text-white/40">{CLASS_UI[pointer.classification].label}</span>
                  </span>
                  <span className="mt-1 block text-[12px] font-medium leading-snug text-white/80">
                    {pointer.wrong}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-white/45">
                    {pointer.tip}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-[12px] leading-snug text-white/55">
          {report
            ? 'No clear mistakes from you in this game.'
            : 'Appears after a review.'}
        </p>
      )}
    </section>
  );
}

function RatingBadge({ color, value }) {
  const isWhite = color === 'w';

  return (
    <div
      className="flex items-center justify-center gap-1.5 rounded-md bg-white/[0.045] px-2 py-2 ring-1 ring-white/[0.04]"
      title={RATING_HINT}
    >
      <Award
        size={14}
        strokeWidth={2.2}
        className="shrink-0 text-[#dcb85d]"
        aria-hidden="true"
      />
      <span
        className={`font-mono text-[15px] font-bold leading-none ${
          value === null ? 'text-white/30' : 'text-white'
        }`}
        aria-label={`Estimated Elo for ${isWhite ? 'White' : 'Black'}: ${
          value === null ? 'not available' : value
        }`}
      >
        {value ?? '–'}
      </span>
    </div>
  );
}

/**
 * The right-hand Game Review rail: coach bubble, white graphite curve, accuracy,
 * move-quality rows, game info, estimated Elo and the big green action button.
 * Works with a finished report, a loading review, or the empty landing state.
 */
export function GameReviewPanel({
  game = null,
  report = null,
  currentPly = 0,
  onSelectPly,
  coachText,
  depth,
  progress = null,
  actionLabel,
  onAction,
  actionBusy = false,
  actionDisabled = false,
  showBestMove = false,
  onShowBestMove,
  showExplainBest = false,
  onExplainBestMove,
}) {
  const whiteName = game?.white?.username || '';
  const blackName = game?.black?.username || '';
  const accuracies = report?.accuracies ?? { w: null, b: null };
  const counts = report?.counts ?? PLACEHOLDER_COUNTS;
  const shownDepth = report?.depth ?? depth;
  const userColor = game?.userColor === 'b' ? 'b' : 'w';

  const whiteEstimate = report
    ? estimateGameRating({
        playerElo: game?.white?.rating,
        opponentElo: game?.black?.rating,
        playerAccuracy: report.accuracies.w,
        opponentAccuracy: report.accuracies.b,
        result: resultScore(game?.white?.result, report.result, 'w'),
      })
    : null;

  const blackEstimate = report
    ? estimateGameRating({
        playerElo: game?.black?.rating,
        opponentElo: game?.white?.rating,
        playerAccuracy: report.accuracies.b,
        opponentAccuracy: report.accuracies.w,
        result: resultScore(game?.black?.result, report.result, 'b'),
      })
    : null;

  const openingLabel = game
    ? [game.eco, game.opening].filter(Boolean).join(' ') || 'Unknown'
    : 'No game selected';

  const timeLabel = game
    ? [
        game.timeClass,
        game.timeControlLabel && game.timeControlLabel !== game.timeClass
          ? game.timeControlLabel
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '–';

  const infoRows = [
    { label: 'Opening', value: openingLabel },
    { label: 'Time', value: timeLabel },
    { label: 'Depth', value: String(shownDepth ?? '–') },
    { label: 'Engine', value: 'Stockfish 19 Lite' },
  ];

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-white/[0.06] bg-panel shadow-[0_1px_0_rgba(0,0,0,0.35)]">
      <div className="flex items-center justify-center gap-2 border-b border-white/[0.07] px-4 py-3">
        <span
          className="grid size-5 shrink-0 place-items-center rounded-full bg-green text-white"
          aria-hidden="true"
        >
          <Sparkles size={12} strokeWidth={2.4} />
        </span>
        <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-white">
          Game Review
        </h2>
      </div>

      <section aria-label="Coach feedback" className="flex items-start gap-3 px-4 pt-4">
        <CoachAvatar className="size-11 shrink-0 rounded-full ring-2 ring-white/10" />
        <div className="relative min-w-0 flex-1 rounded-[10px] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
          <span
            className="absolute -left-1 top-4 size-2 rotate-45 bg-white"
            aria-hidden="true"
          />
          <p className="text-[13px] font-medium leading-snug text-[#262421]">{coachText}</p>
        </div>
      </section>

      {showBestMove || showExplainBest ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-14">
          {showBestMove ? (
            <button
              type="button"
              onClick={onShowBestMove}
              className="btn-stone h-9 px-3 text-xs"
            >
              <Lightbulb size={13} aria-hidden="true" />
              Best Move
            </button>
          ) : null}
          {showExplainBest ? (
            <button
              type="button"
              onClick={onExplainBestMove}
              className="btn-stone h-9 px-3 text-xs"
            >
              <Sparkles size={13} aria-hidden="true" />
              Explain it
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4">
        <EvalGraph
          evaluations={report ? report.evaluations : null}
          moves={report ? report.moves : null}
          currentPly={currentPly}
          onSelectPly={report ? onSelectPly : undefined}
        />
      </div>

      <section aria-label="Game summary" className="mt-4 border-t border-white/[0.07]">
        <div className="grid grid-cols-2 gap-3 px-4 pt-4">
          <AccuracyColumn color="w" name={whiteName} accuracy={accuracies.w} />
          <AccuracyColumn color="b" name={blackName} accuracy={accuracies.b} />
        </div>

        <div className="mt-3.5 border-t border-white/[0.06] px-4 pb-1">
          {CLASSIFICATIONS.map((type) => {
            const ui = CLASS_UI[type];
            const whiteCount = counts.w[type];
            const blackCount = counts.b[type];

            return (
              <div
                key={type}
                className="grid grid-cols-[minmax(0,1fr)_2rem_2rem] items-center gap-2 border-b border-white/[0.055] py-[8px] last:border-b-0"
              >
                <span className="flex min-w-0 items-center gap-2.5 text-[13px] font-medium text-white/80">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ui.hex }}
                    aria-hidden="true"
                  />
                  {ui.label}
                </span>
                <span
                  className={`text-right font-mono text-xs font-semibold tabular-nums ${
                    whiteCount ? 'text-white/90' : 'text-white/20'
                  }`}
                  aria-label={`White: ${whiteCount} ${ui.label}`}
                >
                  {whiteCount}
                </span>
                <span
                  className={`text-right font-mono text-xs font-semibold tabular-nums ${
                    blackCount ? 'text-white/90' : 'text-white/20'
                  }`}
                  aria-label={`Black: ${blackCount} ${ui.label}`}
                >
                  {blackCount}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <PointersSection report={report} userColor={userColor} onSelectPly={onSelectPly} />

      <dl className="space-y-2 border-t border-white/[0.07] px-4 py-3.5 text-xs">
        {infoRows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-3">
            <dt className="shrink-0 text-white/40">{row.label}</dt>
            <dd
              className="min-w-0 truncate text-right font-medium text-white/80"
              title={row.value}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="border-t border-white/[0.07] px-4 py-3.5">
        <p className="text-xs text-white/40">
          Game Rating <span className="text-white/25">(est. Elo)</span>
        </p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <RatingBadge color="w" value={whiteEstimate} />
          <RatingBadge color="b" value={blackEstimate} />
        </div>
        <p className="mt-2 text-[10.5px] leading-snug text-white/30">
          {report
            ? 'From both ratings, both accuracies, and the result. A local estimate, not an official rating.'
            : 'Appears after a review, from ratings, both accuracies, and the result.'}
        </p>
      </div>

      {progress ? (
        <div
          className="px-4 pb-3.5"
          role="progressbar"
          aria-label="Game analysis progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
        >
          <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-white/45">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <LoaderCircle size={12} className="shrink-0 animate-spin text-green" aria-hidden="true" />
              <span className="truncate">{progress.label}</span>
            </span>
            <span className="shrink-0 font-mono text-white/70">{progress.percent}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-green transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(progress.percent, 4)}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-auto border-t border-white/[0.07] p-3.5">
        <button
          type="button"
          onClick={onAction}
          disabled={actionDisabled}
          className="btn-green h-11 w-full text-[15px]"
        >
          {actionBusy ? (
            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          ) : null}
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
