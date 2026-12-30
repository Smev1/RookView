import {
  AlertCircle,
  CalendarDays,
  CalendarX,
  ChevronDown,
  ChevronRight,
  LoaderCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import { formatArchiveLabel, getPerspective } from '../lib/games.js';
import { ResultBadge, TimeBadge } from './Badges.jsx';

const SKELETON_ROWS = [0, 1, 2, 3];

function ReviewButton({ game, onReview }) {
  const label = `Review Game: ${game.white.username} versus ${game.black.username}`;

  return (
    <button
      type="button"
      onClick={() => onReview(game)}
      disabled={game.unsupported}
      title={
        game.unsupported
          ? 'Only standard chess games can be reviewed.'
          : `Review ${game.white.username} vs ${game.black.username}`
      }
      aria-label={label}
      className="btn-review"
    >
      Review Game
      <ChevronRight size={12} aria-hidden="true" />
    </button>
  );
}

function PairingMark({ name }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-8 shrink-0 place-items-center rounded-full bg-green/90 font-display text-xs font-bold text-[#1a260d]"
    >
      {(name || '?').slice(0, 1).toUpperCase()}
    </span>
  );
}

function MobileGameRow({ game, onReview }) {
  const { color, opponent, result, opponentRating } = getPerspective(game);
  const ratingLabel = opponentRating ? `${opponentRating} rating` : 'Unrated';

  return (
    <div className="border-b border-white/[0.05] px-4 py-3.5 transition-colors hover:bg-white/[0.025] md:hidden">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <PairingMark name={opponent.username} />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-5 text-white">
              <span className="font-normal text-white/35">vs </span>
              {opponent.username}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-white/40">
              {ratingLabel} · as {color === 'w' ? 'White' : 'Black'}
              {game.unsupported ? ' · Variant' : ''}
            </p>
          </div>
        </div>
        <ResultBadge result={result} />
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <TimeBadge timeClass={game.timeClass} timeControlLabel={game.timeControlLabel} />
          <span className="whitespace-nowrap font-mono text-[10.5px] text-white/35">
            {game.dateLabel}
          </span>
        </div>
        <ReviewButton game={game} onReview={onReview} />
      </div>
    </div>
  );
}

function WideGameRow({ game, onReview }) {
  const { color, opponent, result, opponentRating } = getPerspective(game);
  const sideLabel = color === 'w' ? 'White' : 'Black';

  return (
    <div role="listitem">
      <MobileGameRow game={game} onReview={onReview} />

      <div className="hidden border-b border-white/[0.05] px-4 py-3 transition-colors hover:bg-white/[0.025] md:grid md:grid-cols-[minmax(0,1fr)_80px_140px_112px_112px] md:items-center md:gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <PairingMark name={opponent.username} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{opponent.username}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-white/40">
              <span>{opponentRating ? `${opponentRating} rating` : 'Unrated'}</span>
              <span aria-hidden="true">·</span>
              <span>as {sideLabel}</span>
              {game.unsupported ? <span className="text-[#ff9385]">· Variant</span> : null}
            </p>
          </div>
        </div>
        <div>
          <ResultBadge result={result} />
        </div>
        <div>
          <TimeBadge timeClass={game.timeClass} timeControlLabel={game.timeControlLabel} />
        </div>
        <div className="whitespace-nowrap font-mono text-[11px] text-white/40">{game.dateLabel}</div>
        <div className="flex md:justify-end">
          <ReviewButton game={game} onReview={onReview} />
        </div>
      </div>
    </div>
  );
}

function ArchiveSelect({
  archives,
  selectedArchive,
  busy,
  loadingArchives,
  onSelectArchive,
}) {
  return (
    <div className="relative">
      <CalendarDays
        size={13}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35"
        aria-hidden="true"
      />
      <select
        aria-label="Choose archive month"
        value={selectedArchive || ''}
        onChange={(event) => onSelectArchive(event.target.value)}
        disabled={busy || !archives.length}
        className="h-9 w-full cursor-pointer appearance-none rounded-md border border-white/10 bg-well pl-8 pr-8 text-[11px] font-medium text-white/85 outline-none transition hover:border-white/20 focus:border-green focus:ring-2 focus:ring-green/25 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {archives.length === 0 ? (
          <option value="">{loadingArchives ? 'Loading months…' : 'No months available'}</option>
        ) : (
          archives.map((url) => (
            <option key={url} value={url}>
              {formatArchiveLabel(url)}
            </option>
          ))
        )}
      </select>
      <ChevronDown
        size={13}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40"
        aria-hidden="true"
      />
    </div>
  );
}

function LoadingBlock({ text }) {
  return (
    <div role="status" aria-live="polite">
      <div className="flex items-center gap-2 border-b border-white/[0.05] px-4 py-3.5 text-xs font-medium text-white/45">
        <LoaderCircle size={14} className="animate-spin text-green" aria-hidden="true" />
        <span>{text}</span>
      </div>
      {SKELETON_ROWS.map((row) => (
        <div
          key={row}
          className="flex animate-pulse items-center gap-3 border-b border-white/[0.04] px-4 py-3.5 last:border-b-0"
        >
          <div className="size-8 shrink-0 rounded-full bg-white/[0.07]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-2.5 w-28 rounded-full bg-white/[0.09]" />
            <div className="h-2 w-40 max-w-full rounded-full bg-white/[0.05]" />
          </div>
          <div className="h-7 w-20 shrink-0 rounded bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

function ErrorBlock({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-start px-4 py-6 text-left">
      <span className="grid size-9 place-items-center rounded-md bg-[#fa412d]/15 text-[#ff9385]">
        <AlertCircle size={18} aria-hidden="true" />
      </span>
      <p className="mt-3 max-w-sm text-sm font-medium leading-relaxed text-white/80">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn-stone mt-3.5">
          <RefreshCw size={13} aria-hidden="true" />
          Try again
        </button>
      ) : null}
    </div>
  );
}

function EmptyBlock({ icon: Icon, title, message }) {
  return (
    <div className="flex flex-col items-start px-4 py-7 text-left">
      <span className="grid size-9 place-items-center rounded-md bg-white/[0.05] text-white/55">
        <Icon size={17} aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-semibold text-white">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-white/40">{message}</p>
    </div>
  );
}

/**
 * Scrollable game list with a month selector and loading, empty and error states.
 */
export function GameLibrary({
  username,
  archives,
  selectedArchive,
  games,
  status,
  error,
  notice,
  onSelectArchive,
  onReview,
  onRetry,
  onRefresh,
}) {
  const busy = status === 'loading_archives' || status === 'loading_games';
  const loadingArchives = status === 'loading_archives';
  const archiveLabel = selectedArchive ? formatArchiveLabel(selectedArchive) : 'latest month';
  const ready = status === 'ready';

  const loadingText = loadingArchives
    ? `Looking up @${username} on Chess.com…`
    : `Fetching ${archiveLabel} games…`;

  const headerSummary = loadingArchives
    ? 'Looking up archive months…'
    : status === 'loading_games'
      ? `Loading ${archiveLabel}…`
      : ready
        ? `${archiveLabel} / newest first`
        : status === 'error'
          ? 'Games could not be loaded'
          : 'Search a Chess.com username to begin.';

  let body;
  if (status === 'idle') {
    body = (
      <EmptyBlock
        icon={Search}
        title="Find a game to review"
        message="Search a Chess.com username above and pick a month to see recent games."
      />
    );
  } else if (busy) {
    body = <LoadingBlock text={loadingText} />;
  } else if (status === 'error') {
    body = <ErrorBlock message={error || 'Games could not be loaded.'} onRetry={onRetry} />;
  } else if (!games.length) {
    body = (
      <EmptyBlock
        icon={CalendarX}
        title="No games in this month"
        message={
          notice || `No games were played in ${archiveLabel}. Choose another month from the list.`
        }
      />
    );
  } else {
    body = (
      <div role="list" aria-label={`Games for ${username}`}>
        {games.map((game, index) => (
          <WideGameRow key={`${game.id}-${index}`} game={game} onReview={onReview} />
        ))}
      </div>
    );
  }

  return (
    <section
      className="overflow-hidden rounded-lg border border-white/[0.06] bg-panel"
      aria-label={`Chess.com games for ${username}`}
    >
      <header className="flex flex-col gap-3 border-b border-white/[0.07] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate font-display text-[1.35rem] font-bold leading-tight tracking-[-0.02em] text-white">
            Games for <span className="text-[#a3d670]">@{username || '…'}</span>
          </h2>
          <p className="mt-1 truncate text-xs text-white/45">{headerSummary}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {ready ? (
            <span className="shrink-0 rounded-md bg-white/[0.06] px-2.5 py-1.5 font-mono text-[11px] font-medium text-white/65">
              {games.length} {games.length === 1 ? 'game' : 'games'}
            </span>
          ) : null}
          {onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={busy}
              aria-label="Refresh games"
              title="Fetch the latest games from Chess.com"
              className="icon-button disabled:cursor-not-allowed disabled:opacity-35"
            >
              <RefreshCw size={14} className={busy ? 'animate-spin' : undefined} aria-hidden="true" />
            </button>
          ) : null}
          <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
            <ArchiveSelect
              archives={archives}
              selectedArchive={selectedArchive}
              busy={busy}
              loadingArchives={loadingArchives}
              onSelectArchive={onSelectArchive}
            />
          </div>
        </div>
      </header>

      {ready && games.length > 0 ? (
        <div className="hidden border-b border-white/[0.06] bg-well/50 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/30 md:grid md:grid-cols-[minmax(0,1fr)_80px_140px_112px_112px] md:gap-3">
          <span>Opponent</span>
          <span>Result</span>
          <span>Time control</span>
          <span>Date played</span>
          <span className="text-right">Review</span>
        </div>
      ) : null}

      <div className="scroll-area max-h-[540px] overflow-y-auto">{body}</div>
    </section>
  );
}
