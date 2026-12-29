import { useId, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CalendarX,
  ChevronRight,
  Clock3,
  Flame,
  KeyRound,
  LogOut,
  Puzzle,
  RefreshCw,
  Search,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { defaultPieces } from 'react-chessboard';
import { BOARD_DARK, BOARD_LIGHT } from '../lib/boardTheme.js';
import {
  accuracyLabel,
  buildClassStats,
  buildPeak,
  buildPuzzleStats,
  buildRatingCards,
  buildRecentForm,
  countryCodeFromUrl,
  formatJoined,
  formatNumber,
  scoresFor,
  userColorFor,
  userResultFor,
  usernameInitial,
} from '../lib/profile.js';
import { ResultBadge } from './Badges.jsx';
import { ProfileAvatar } from './DefaultAvatar.jsx';

const CARD = 'rounded-lg border border-white/[0.06] bg-panel-2';
const HISTORY_GRID =
  'md:grid-cols-[44px_minmax(0,1fr)_54px_64px_42px_88px_72px] md:gap-2.5';
const OVERVIEW_GAME_LIMIT = 8;
const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'games', label: 'Games' },
  { id: 'stats', label: 'Stats' },
];
const CARD_ICONS = { blitz: Zap, rapid: Timer, puzzles: Puzzle };
const RESULT_MARKS = {
  win: { letter: 'W', title: 'Win', className: 'bg-green text-white' },
  loss: { letter: 'L', title: 'Loss', className: 'bg-[#c94a45] text-white' },
  draw: { letter: 'D', title: 'Draw', className: 'bg-white/25 text-white' },
  aborted: { letter: '–', title: 'Aborted', className: 'bg-white/10 text-white/40' },
  unknown: { letter: '–', title: 'No result', className: 'bg-white/10 text-white/40' },
};
const THEME_ROWS = [
  [null, null, null, null, null, 'bR', 'bN', 'bB'],
  [null, null, null, null, null, 'wK', 'wQ', 'wN'],
];

function Sparkline({ values }) {
  const rawId = useId();
  const gradientId = `spark-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const width = 240;
  const height = 40;
  const padX = 2;
  const padY = 5;

  if (!values || values.length < 2) {
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-2.5 block h-10 w-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line
          x1={padX}
          x2={width - padX}
          y1={height / 2}
          y2={height / 2}
          stroke="#ffffff"
          strokeOpacity="0.1"
          strokeWidth="1.5"
          strokeDasharray="3 5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => ({
    x: padX + (index / (values.length - 1)) * (width - padX * 2),
    y: padY + (1 - (value - min) / span) * (height - padY * 2),
  }));
  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width - padX} ${height} L ${padX} ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mt-2.5 block h-10 w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#63b3df" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#63b3df" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="#63b3df"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function RatingCard({ card }) {
  const Icon = CARD_ICONS[card.id] || Zap;
  const { delta } = card;

  return (
    <article className={`${CARD} overflow-hidden p-3.5`} aria-label={`${card.label} rating`}>
      <div className="flex items-start gap-2.5">
        <span
          className="grid size-8 shrink-0 place-items-center rounded-md"
          style={{ color: card.color }}
          aria-hidden="true"
        >
          <Icon
            size={24}
            fill={card.id === 'rapid' ? 'none' : 'currentColor'}
            strokeWidth={card.id === 'rapid' ? 2.1 : 1.5}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium leading-none text-white/40">{card.label}</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <p className="text-[22px] font-bold leading-none text-white">
              {card.rating !== null ? formatNumber(card.rating) : '–'}
            </p>
            {delta !== null && delta !== 0 ? (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-bold leading-none ${
                  delta > 0 ? 'text-[#8bc56a]' : 'text-[#f0786c]'
                }`}
                title="Rating change across the recent games loaded here"
              >
                {delta > 0 ? (
                  <ArrowUp size={11} aria-hidden="true" />
                ) : (
                  <ArrowDown size={11} aria-hidden="true" />
                )}
                {Math.abs(delta)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 min-h-[15px] truncate text-[10.5px] leading-[15px] text-white/30">
            {card.note || '\u00A0'}
          </p>
        </div>
      </div>
      <Sparkline values={card.sparkline} />
    </article>
  );
}

function RatingCards({ cards }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map((card) => (
        <RatingCard key={card.id} card={card} />
      ))}
    </div>
  );
}

function PlayerLine({ player, isUser, isWhite }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className={`grid size-4 shrink-0 place-items-center rounded-[2px] text-[9px] font-bold leading-none ${
          isWhite
            ? 'bg-[#f1f0ec] text-[#262421]'
            : 'bg-[#4a4642] text-white ring-1 ring-white/10'
        }`}
      >
        {usernameInitial(player.username)}
      </span>
      <span
        className={`truncate text-[12.5px] leading-4 ${
          isUser ? 'font-bold text-white' : 'font-medium text-white/85'
        }`}
        title={player.username}
      >
        {player.username}
      </span>
      {Number.isFinite(player.rating) ? (
        <span className="shrink-0 text-[11px] leading-4 text-white/35">
          ({player.rating})
        </span>
      ) : null}
      {isUser ? (
        <span className="ml-0.5 shrink-0 rounded bg-green/15 px-1 py-px text-[8.5px] font-bold uppercase tracking-[0.06em] text-[#a3d670]">
          You
        </span>
      ) : null}
    </div>
  );
}

function ResultMark({ result }) {
  const mark = RESULT_MARKS[result] || RESULT_MARKS.unknown;

  return (
    <span
      title={mark.title}
      aria-label={`Result: ${mark.title}`}
      className={`grid size-5 shrink-0 place-items-center rounded-[3px] text-[10px] font-bold leading-none ${mark.className}`}
    >
      {mark.letter}
    </span>
  );
}

function ProfileReviewButton({ game, onReview }) {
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
      aria-label={`Review Game: ${game.white.username} versus ${game.black.username}`}
      className="btn-review"
    >
      Review
      <ChevronRight size={12} aria-hidden="true" />
    </button>
  );
}

function timeLabelFor(game) {
  if (game.timeClass === 'Daily') return 'Daily';
  return game.timeControlLabel || game.timeClass || '—';
}

function GameRow({ game, username, onReview }) {
  const userColor = userColorFor(game, username);
  const userIsWhite = userColor === 'w';
  const result = userResultFor(game, username);
  const scores = scoresFor(game);
  const accuracy = game.accuracy || { w: null, b: null };
  const hasAccuracyBoth = accuracy.w !== null || accuracy.b !== null;
  const timeLabel = timeLabelFor(game);

  return (
    <div
      role="listitem"
      className="border-b border-white/[0.055] transition-colors last:border-b-0 hover:bg-white/[0.018]"
    >
      {/* Phones: compact card with both players and a result badge. */}
      <div className="p-4 md:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <PlayerLine player={game.white} isUser={userIsWhite} isWhite />
            <PlayerLine player={game.black} isUser={!userIsWhite} isWhite={false} />
          </div>
          <ResultBadge result={result} />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] leading-4 text-white/40">
            <span className="inline-flex items-center gap-1">
              <Clock3 size={11} className="text-green" aria-hidden="true" />
              {game.timeClass}
              {game.timeControlLabel && game.timeControlLabel !== game.timeClass
                ? ` · ${game.timeControlLabel}`
                : ''}
            </span>
            <span>
              Accuracy{' '}
              {hasAccuracyBoth
                ? `${accuracyLabel(accuracy.w)} / ${accuracyLabel(accuracy.b)}`
                : '–'}
            </span>
            <span>{game.moveCount !== null ? `${game.moveCount} moves` : 'Moves –'}</span>
            <span>{game.dateLabel}</span>
          </div>
          <ProfileReviewButton game={game} onReview={onReview} />
        </div>
      </div>

      {/* Tablets and desktops: table row like the Chess.com profile history. */}
      <div className={`hidden px-4 py-3 md:grid md:items-center ${HISTORY_GRID}`}>
        <div className="flex flex-col items-center gap-1 text-center">
          <Clock3 size={17} className="text-green" aria-hidden="true" />
          <span className="whitespace-nowrap text-[10px] font-medium leading-none text-white/45">
            {timeLabel}
          </span>
        </div>

        <div className="min-w-0 space-y-1.5">
          <PlayerLine player={game.white} isUser={userIsWhite} isWhite />
          <PlayerLine player={game.black} isUser={!userIsWhite} isWhite={false} />
        </div>

        <div className="flex items-center justify-end gap-2">
          <div className="flex flex-col items-end gap-1 text-[11px] font-semibold leading-none text-white/75">
            <span>{scores.white}</span>
            <span>{scores.black}</span>
          </div>
          <ResultMark result={result} />
        </div>

        <div className="flex flex-col gap-1 text-[11px] font-medium leading-none">
          <span className={accuracy.w !== null ? 'text-white/75' : 'text-white/25'}>
            {accuracyLabel(accuracy.w)}
          </span>
          <span className={accuracy.b !== null ? 'text-white/75' : 'text-white/25'}>
            {accuracyLabel(accuracy.b)}
          </span>
        </div>

        <div className="font-mono text-[11px] text-white/65">{game.moveCount ?? '–'}</div>

        <div className="whitespace-nowrap font-mono text-[10.5px] text-white/45">
          {game.dateLabel}
        </div>

        <div className="flex justify-end">
          <ProfileReviewButton game={game} onReview={onReview} />
        </div>
      </div>
    </div>
  );
}

function GameHistoryCard({
  games,
  totalCount,
  username,
  onReview,
  subtitle,
  showViewAll = false,
  onViewAll,
}) {
  return (
    <section className={`${CARD} overflow-hidden`} aria-label="Game history">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-white/[0.06] px-4 py-3">
        <h2 className="text-[15px] font-bold leading-tight text-white">
          Game History <span className="font-normal text-white/35">({totalCount})</span>
        </h2>
        {subtitle ? (
          <span className="truncate text-[11px] text-white/35">{subtitle}</span>
        ) : null}
      </header>

      {games.length > 0 ? (
        <>
          <div
            className={`hidden border-b border-white/[0.055] bg-well/40 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/30 md:grid ${HISTORY_GRID}`}
            aria-hidden="true"
          >
            <span />
            <span>Players</span>
            <span>Result</span>
            <span>Accuracy</span>
            <span>Moves</span>
            <span>Date</span>
            <span />
          </div>
          <div role="list" aria-label={`Recent games for ${username}`}>
            {games.map((game, index) => (
              <GameRow
                key={`${game.id ?? 'game'}-${index}`}
                game={game}
                username={username}
                onReview={onReview}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center px-4 py-8 text-center">
          <span
            className="grid size-10 place-items-center rounded-md bg-white/[0.05] text-white/40"
            aria-hidden="true"
          >
            <CalendarX size={18} />
          </span>
          <p className="mt-3 text-sm font-semibold text-white">No recent games found</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-white/40">
            Play a game on Chess.com and check back. Older months load on the Find a game page.
          </p>
        </div>
      )}

      {showViewAll && onViewAll ? (
        <div className="border-t border-white/[0.06] px-4 py-2.5 text-center">
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-semibold text-[#a3d670] transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
          >
            View all {totalCount} games
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}

function ReviewCalloutCard({ games, onReview }) {
  const latest = games.find((game) => !game.unsupported) || null;

  return (
    <section className={`${CARD} overflow-hidden`} aria-label="Start a game review">
      <h2 className="border-b border-white/[0.06] px-4 py-3 text-[15px] font-bold leading-tight text-white">
        Game Review
      </h2>
      <div className="flex flex-col items-center justify-center gap-3 px-4 py-4 text-center sm:flex-row sm:gap-4">
        <p className="text-[13px] leading-snug text-white/45">
          {latest
            ? 'Start with your latest game, or pick another one below.'
            : 'No recent standard game is ready to review yet.'}
        </p>
        <button
          type="button"
          onClick={() => onReview(latest)}
          disabled={!latest}
          title={
            latest
              ? `Review ${latest.white.username} vs ${latest.black.username}`
              : 'No reviewable game yet'
          }
          className="btn-green h-9 shrink-0 px-4 text-[13px]"
        >
          <Sparkles size={14} aria-hidden="true" />
          Review Latest Game
        </button>
      </div>
    </section>
  );
}

function BoardThemeCard() {
  return (
    <section className={`${CARD} overflow-hidden`} aria-label="Board theme">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <h2 className="text-sm font-bold text-white">Your theme</h2>
        <span className="text-[10px] font-medium text-white/35">Green board</span>
      </div>
      <div className="grid grid-cols-8" aria-hidden="true">
        {THEME_ROWS.flatMap((row, rowIndex) =>
          row.map((piece, columnIndex) => {
            const isDark = (rowIndex + columnIndex) % 2 === 1;
            const Piece = piece ? defaultPieces[piece] : null;

            return (
              <div
                key={`${rowIndex}-${columnIndex}`}
                className="grid aspect-square place-items-center"
                style={{ backgroundColor: isDark ? BOARD_DARK : BOARD_LIGHT }}
              >
                {Piece ? (
                  <span className="block size-[72%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
                    <Piece />
                  </span>
                ) : null}
              </div>
            );
          }),
        )}
      </div>
    </section>
  );
}

function ProfileSidebar({ stats, games, username }) {
  const form = buildRecentForm(games, username);
  const peak = buildPeak(stats);
  const formSummary = form.played
    ? `${form.wins}W · ${form.draws}D · ${form.losses}L in the last ${form.played} ${
        form.played === 1 ? 'game' : 'games'
      }`
    : 'No finished games loaded yet.';

  return (
    <aside className="min-w-0 space-y-4" aria-label="Profile highlights">
      <section className={`${CARD} p-4`}>
        <div className="flex items-start gap-3">
          <span
            className="grid size-9 shrink-0 place-items-center rounded-md bg-[#f2a33e]/10 text-[#f2a33e]"
            aria-hidden="true"
          >
            <Flame size={22} fill="currentColor" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold leading-tight text-white">
              {form.streak > 0 ? `${form.streak} Win Streak` : 'Recent Form'}
            </h2>
            <p className="mt-1 text-[11px] leading-snug text-white/45">{formSummary}</p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-3 border-t border-white/[0.06] pt-4">
          <span
            className="grid size-9 shrink-0 place-items-center rounded-md bg-white/[0.05] text-white/50"
            aria-hidden="true"
          >
            <Trophy size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold leading-tight text-white">
              {peak ? `${peak.label} Peak` : 'Peak Rating'}
            </h2>
            <p className="mt-1 text-[11px] leading-snug text-white/45">
              {peak
                ? `${formatNumber(peak.rating)} best rating`
                : 'Play rated games on Chess.com to see this.'}
            </p>
          </div>
        </div>
      </section>

      <BoardThemeCard />

      <section className={`${CARD} p-4`} aria-label="Local sign-in">
        <div className="flex items-center gap-2 text-white/80">
          <KeyRound size={14} className="text-green" aria-hidden="true" />
          <h2 className="text-sm font-bold">Local sign-in</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-white/45">
          RookView keeps only your Chess.com username in this browser. No password is stored.
        </p>
      </section>
    </aside>
  );
}

function ProfileFlag({ code, name }) {
  const [failed, setFailed] = useState(false);

  if (!code) return null;

  if (failed) {
    return (
      <span
        className="rounded-sm bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white/60"
        title={name || code}
      >
        {code}
      </span>
    );
  }

  const lower = code.toLowerCase();

  return (
    <img
      src={`https://flagcdn.com/w40/${lower}.png`}
      srcSet={`https://flagcdn.com/w80/${lower}.png 2x`}
      alt={name ? `${name} flag` : `${code} flag`}
      title={name || code}
      loading="lazy"
      className="h-4 w-6 shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(255,255,255,0.14)]"
      onError={() => setFailed(true)}
    />
  );
}

function ProfileHeader({ profile, country, tab, onTabChange, onSignOut, onBrowse }) {
  const countryCode = countryCodeFromUrl(profile.country) || country?.code || '';
  const joined = formatJoined(profile.joined);
  const followersRaw = Number(profile.followers);
  const followers = Number.isFinite(followersRaw) && followersRaw >= 0 ? followersRaw : null;
  const status = String(profile.status || '').toLowerCase();
  const online = status === 'online' || status === 'playing';
  const statusLabel = online ? 'Online now' : status === 'offline' ? 'Offline' : '';
  const tabClass = (id) =>
    `-mb-px inline-flex shrink-0 items-center border-b-2 px-0.5 py-3 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-white/60 ${
      tab === id ? 'border-green text-white' : 'border-transparent text-white/45 hover:text-white/80'
    }`;

  return (
    <section className={`${CARD} overflow-hidden`} aria-label="Profile header">
      <div className="flex flex-col gap-4 px-4 pb-5 pt-5 sm:flex-row sm:gap-6 sm:px-6 sm:pb-6 sm:pt-6">
        <ProfileAvatar src={profile.avatar} className="size-24 sm:size-32" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="min-w-0 break-words font-display text-[28px] font-bold leading-none tracking-[-0.02em] text-white sm:text-[32px]">
              {profile.username}
            </h1>
            <ProfileFlag code={countryCode} name={country?.name} />
          </div>

          <p className="mt-2.5 text-[13px] leading-snug text-white/40">
            Signed in on this browser. RookView saves only your Chess.com username.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-white/45">
            {joined ? (
              <span>
                <span className="text-white/70">{joined}</span> Joined
              </span>
            ) : null}
            {followers !== null ? (
              <span>
                <span className="text-white/70">{formatNumber(followers)}</span>{' '}
                {followers === 1 ? 'Follower' : 'Followers'}
              </span>
            ) : null}
            {statusLabel ? (
              <span className={online ? 'text-[#a3d670]' : ''}>{statusLabel}</span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
          <button type="button" onClick={onBrowse} className="btn-stone h-9">
            <Search size={13} aria-hidden="true" />
            Find a game
          </button>
          <button type="button" onClick={onSignOut} className="btn-stone h-9">
            <LogOut size={13} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Profile sections"
        className="scroll-area flex gap-6 overflow-x-auto border-t border-white/[0.06] px-4 sm:px-6"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`profile-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls="profile-tab-panel"
            className={tabClass(item.id)}
            onClick={() => onTabChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function StatClassCard({ entry }) {
  return (
    <article className={`${CARD} p-4`} aria-label={`${entry.label} statistics`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/40">
          {entry.label}
        </h3>
        {entry.best !== null ? (
          <span className="text-[10.5px] text-white/35">Best {formatNumber(entry.best)}</span>
        ) : null}
      </div>

      <p className="mt-2 text-[26px] font-bold leading-none text-white">
        {entry.rating !== null ? formatNumber(entry.rating) : '–'}
      </p>

      {entry.total > 0 ? (
        <>
          <div
            className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
            aria-hidden="true"
          >
            <span className="bg-green" style={{ width: `${(entry.win / entry.total) * 100}%` }} />
            <span className="bg-white/25" style={{ width: `${(entry.draw / entry.total) * 100}%` }} />
            <span
              className="bg-[#d9534f]"
              style={{ width: `${(entry.loss / entry.total) * 100}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/45">
            <span>
              <span className="font-semibold text-white/80">{formatNumber(entry.win)}</span>{' '}
              {entry.win === 1 ? 'win' : 'wins'}
            </span>
            <span>
              <span className="font-semibold text-white/80">{formatNumber(entry.draw)}</span>{' '}
              {entry.draw === 1 ? 'draw' : 'draws'}
            </span>
            <span>
              <span className="font-semibold text-white/80">{formatNumber(entry.loss)}</span>{' '}
              {entry.loss === 1 ? 'loss' : 'losses'}
            </span>
            {entry.winRate !== null ? (
              <span className="ml-auto font-semibold text-white/70">{entry.winRate}% win</span>
            ) : null}
          </div>
        </>
      ) : (
        <p className="mt-2 text-xs text-white/35">No rated games in this category yet.</p>
      )}
    </article>
  );
}

function PuzzleStatCard({ puzzle }) {
  return (
    <article className={`${CARD} p-4`} aria-label="Puzzle statistics">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/40">
        Puzzles
      </h3>
      <p className="mt-2 text-[26px] font-bold leading-none text-white">
        {puzzle.highest !== null ? formatNumber(puzzle.highest) : '–'}
      </p>
      {puzzle.highest !== null ? (
        <dl className="mt-3 space-y-1.5 text-[11px] text-white/45">
          <div className="flex items-center justify-between gap-2">
            <dt>Best puzzle rating</dt>
            <dd className="font-semibold text-white/75">{formatNumber(puzzle.highest)}</dd>
          </div>
          {puzzle.lowest !== null ? (
            <div className="flex items-center justify-between gap-2">
              <dt>Lowest puzzle rating</dt>
              <dd className="font-semibold text-white/75">{formatNumber(puzzle.lowest)}</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="mt-2 text-xs text-white/35">No puzzle rating yet.</p>
      )}
    </article>
  );
}

function ProfileStatsTab({ stats }) {
  const classes = buildClassStats(stats);
  const puzzle = buildPuzzleStats(stats);

  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-white/40">
        All-time ratings and records from Chess.com public stats.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {classes.map((entry) => (
          <StatClassCard key={entry.id} entry={entry} />
        ))}
        <PuzzleStatCard puzzle={puzzle} />
      </div>
    </div>
  );
}

function ProfileSkeleton({ username }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading Chess.com profile for @{username}…</span>
      <div className={`${CARD} overflow-hidden`}>
        <div className="flex gap-4 p-5 sm:gap-6 sm:p-6">
          <div className="size-24 shrink-0 animate-pulse rounded-md bg-white/[0.07] sm:size-32" />
          <div className="min-w-0 flex-1 space-y-3 pt-1">
            <div className="h-7 w-48 max-w-full animate-pulse rounded bg-white/[0.08]" />
            <div className="h-3 w-64 max-w-full animate-pulse rounded bg-white/[0.05]" />
            <div className="flex gap-4 pt-3">
              <div className="h-3 w-20 animate-pulse rounded bg-white/[0.05]" />
              <div className="h-3 w-24 animate-pulse rounded bg-white/[0.05]" />
            </div>
          </div>
        </div>
        <div className="flex gap-6 border-t border-white/[0.06] px-5 py-3.5 sm:px-6">
          <div className="h-4 w-16 animate-pulse rounded bg-white/[0.06]" />
          <div className="h-4 w-12 animate-pulse rounded bg-white/[0.06]" />
          <div className="h-4 w-12 animate-pulse rounded bg-white/[0.06]" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className={`${CARD} h-[132px] animate-pulse p-4`}>
            <div className="h-3 w-14 rounded bg-white/[0.07]" />
            <div className="mt-3 h-7 w-20 rounded bg-white/[0.08]" />
            <div className="mt-8 h-8 rounded bg-white/[0.04]" />
          </div>
        ))}
      </div>
      <div className={`${CARD} min-h-72 animate-pulse`} />
    </div>
  );
}

function ProfileError({ username, error, onRetry, onSignIn }) {
  return (
    <div className={`${CARD} mx-auto mt-5 max-w-lg p-6 text-center sm:mt-8 sm:p-8`}>
      <span
        className="mx-auto grid size-10 place-items-center rounded-md bg-[#fa412d]/15 text-[#ff9385]"
        aria-hidden="true"
      >
        <AlertCircle size={19} />
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold leading-tight text-white">
        Could not load @{username}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-white/50">
        {error || 'Something went wrong while loading this profile. Try again.'}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRetry} className="btn-green h-10 px-4 text-[13px]">
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </button>
        <button type="button" onClick={onSignIn} className="btn-stone h-10">
          Sign in with another username
        </button>
      </div>
    </div>
  );
}

/**
 * The Chess.com-style profile: header, rating cards, recent game history with
 * Review buttons, and a side column with form, peak rating and local sign-in info.
 */
export function ProfileView({
  username,
  profile,
  stats,
  country,
  games = [],
  months = [],
  status,
  error,
  onRetry,
  onSignOut,
  onBrowse,
  onReview,
}) {
  const [tab, setTab] = useState('overview');

  if (!profile) {
    if (status === 'error') {
      return (
        <ProfileError
          username={username}
          error={error}
          onRetry={onRetry}
          onSignIn={onSignOut}
        />
      );
    }
    return <ProfileSkeleton username={username} />;
  }

  const displayName = profile.username || username;
  const cards = buildRatingCards(stats, games, displayName);
  const loadedMonths = months.filter((month) => month.count > 0);
  let monthsLabel = '';
  if (loadedMonths.length === 1) monthsLabel = loadedMonths[0].label;
  else if (loadedMonths.length > 1) {
    monthsLabel = `${loadedMonths[loadedMonths.length - 1].label} – ${loadedMonths[0].label}`;
  }
  const historySubtitle = monthsLabel ? `${monthsLabel} · newest first` : '';
  const activeTabLabel = TABS.find((item) => item.id === tab)?.label || 'Overview';

  return (
    <div className="space-y-4">
      <ProfileHeader
        profile={profile}
        country={country}
        tab={tab}
        onTabChange={setTab}
        onSignOut={onSignOut}
        onBrowse={onBrowse}
      />

      <div
        id="profile-tab-panel"
        role="tabpanel"
        aria-labelledby={`profile-tab-${tab}`}
        aria-label={`${activeTabLabel} profile content`}
      >
        {tab === 'overview' ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-4">
              <RatingCards cards={cards} />
              <ReviewCalloutCard games={games} onReview={onReview} />
              <GameHistoryCard
                games={games.slice(0, OVERVIEW_GAME_LIMIT)}
                totalCount={games.length}
                username={displayName}
                onReview={onReview}
                subtitle={historySubtitle}
                showViewAll={games.length > OVERVIEW_GAME_LIMIT}
                onViewAll={() => setTab('games')}
              />
            </div>
            <ProfileSidebar stats={stats} games={games} username={displayName} />
          </div>
        ) : null}

        {tab === 'games' ? (
          <GameHistoryCard
            games={games}
            totalCount={games.length}
            username={displayName}
            onReview={onReview}
            subtitle={historySubtitle}
          />
        ) : null}

        {tab === 'stats' ? <ProfileStatsTab stats={stats} /> : null}
      </div>

      <p className="pt-1 text-center text-[11px] leading-relaxed text-white/25">
        Profile data comes from the public Chess.com API. RookView is a local game review tool.
      </p>
    </div>
  );
}
