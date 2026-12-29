export const USERNAME_PATTERN = /^[A-Za-z0-9_-]{2,30}$/;

export function normalizeUsernameInput(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/^@+/, '');
}

export function usernameInitial(name) {
  return (String(name || '?').trim().slice(0, 1) || '?').toUpperCase();
}

export function formatNumber(value) {
  if (!Number.isFinite(value)) return '–';
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatJoined(unixSeconds) {
  const value = Number(unixSeconds);
  if (!Number.isFinite(value) || value <= 0) return '';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value * 1000));
}

export function countryCodeFromUrl(url) {
  const match = String(url ?? '').match(/\/country\/([A-Za-z]{2})\/?$/);
  return match ? match[1].toUpperCase() : '';
}

export function countryFlag(code) {
  const upper = String(code ?? '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '';
  return String.fromCodePoint(...[...upper].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

export function accuracyLabel(value) {
  if (value === null || value === undefined) return '–';
  const number = Number(value);
  if (!Number.isFinite(number)) return '–';
  return number.toFixed(1);
}

export function userColorFor(game, username) {
  const name = String(username ?? '').toLowerCase();
  const white = String(game?.white?.username ?? '').toLowerCase();
  const black = String(game?.black?.username ?? '').toLowerCase();

  if (name && white === name) return 'w';
  if (name && black === name) return 'b';
  return game?.userColor === 'b' ? 'b' : 'w';
}

export function userResultFor(game, username) {
  const color = userColorFor(game, username);
  const result = color === 'w' ? game?.white?.result : game?.black?.result;
  return ['win', 'loss', 'draw', 'aborted'].includes(result) ? result : 'unknown';
}

/** The two score numbers shown beside each game in the profile history. */
export function scoresFor(game) {
  const label = game?.resultLabel;
  if (label === '1-0') return { white: '1', black: '0' };
  if (label === '0-1') return { white: '0', black: '1' };
  if (
    label === '½–½' ||
    (game?.white?.result === 'draw' && game?.black?.result === 'draw')
  ) {
    return { white: '½', black: '½' };
  }
  return { white: '–', black: '–' };
}

const RATING_CARD_DEFS = [
  { id: 'blitz', statsKey: 'chess_blitz', label: 'Blitz', color: '#f2c14e' },
  { id: 'rapid', statsKey: 'chess_rapid', label: 'Rapid', color: '#81b64c' },
  { id: 'puzzles', label: 'Puzzles', color: '#f28c38' },
];

const RECENT_SERIES_LIMIT = 24;

function ratingSeriesFor(games, username, timeClassId) {
  const series = [];

  // Games are newest first. The sparkline runs from oldest to newest.
  for (const game of [...(games || [])].reverse()) {
    if (String(game?.timeClass || '').toLowerCase() !== timeClassId) continue;

    const color = userColorFor(game, username);
    const rating = color === 'w' ? game.white?.rating : game.black?.rating;
    if (Number.isFinite(rating)) series.push(rating);
  }

  return series.slice(-RECENT_SERIES_LIMIT);
}

/** Blitz, Rapid and Puzzles cards for the profile. Ratings come from real stats. */
export function buildRatingCards(stats, games = [], username = '') {
  return RATING_CARD_DEFS.map((def) => {
    if (def.id === 'puzzles') {
      const highest = Number(stats?.tactics?.highest?.rating);
      const rating = Number.isFinite(highest) && highest > 0 ? highest : null;

      return {
        ...def,
        rating,
        delta: null,
        sparkline: [],
        note: rating !== null ? 'Puzzle best' : 'No puzzle rating yet',
      };
    }

    const classStats = stats?.[def.statsKey];
    const series = ratingSeriesFor(games, username, def.id);
    const lastStatsRating = Number(classStats?.last?.rating);
    const rating =
      Number.isFinite(lastStatsRating) && lastStatsRating > 0
        ? lastStatsRating
        : series.length
          ? series[series.length - 1]
          : null;
    const bestRaw = Number(classStats?.best?.rating);
    const best = Number.isFinite(bestRaw) && bestRaw > 0 ? bestRaw : null;
    const delta = series.length >= 2 ? series[series.length - 1] - series[0] : null;

    let note = '';
    if (delta === null && best !== null) note = `Best ${formatNumber(best)}`;
    else if (rating === null) note = 'Not rated yet';

    return { ...def, rating, best, delta, sparkline: series, note };
  });
}

/** Win/loss/draw form from the loaded recent games. The streak counts wins in a row. */
export function buildRecentForm(games = [], username = '') {
  const finished = games
    .map((game) => userResultFor(game, username))
    .filter((result) => ['win', 'loss', 'draw'].includes(result));

  let streak = 0;
  for (const result of finished) {
    if (result === 'win') streak += 1;
    else break;
  }

  const recent = finished.slice(0, 10);
  const wins = recent.filter((result) => result === 'win').length;
  const draws = recent.filter((result) => result === 'draw').length;
  const losses = recent.filter((result) => result === 'loss').length;

  return { streak, played: recent.length, wins, draws, losses };
}

const CLASS_DEFS = [
  { id: 'bullet', statsKey: 'chess_bullet', label: 'Bullet' },
  { id: 'blitz', statsKey: 'chess_blitz', label: 'Blitz' },
  { id: 'rapid', statsKey: 'chess_rapid', label: 'Rapid' },
  { id: 'daily', statsKey: 'chess_daily', label: 'Daily' },
];

/** Lifetime rating, best rating and win/loss/draw record for each time class. */
export function buildClassStats(stats) {
  return CLASS_DEFS.map((def) => {
    const data = stats?.[def.statsKey];
    const last = Number(data?.last?.rating);
    const best = Number(data?.best?.rating);
    const win = Math.max(0, Number(data?.record?.win) || 0);
    const loss = Math.max(0, Number(data?.record?.loss) || 0);
    const draw = Math.max(0, Number(data?.record?.draw) || 0);
    const total = win + loss + draw;

    return {
      ...def,
      rating: Number.isFinite(last) && last > 0 ? last : null,
      best: Number.isFinite(best) && best > 0 ? best : null,
      win,
      loss,
      draw,
      total,
      winRate: total > 0 ? Math.round((win / total) * 100) : null,
    };
  });
}

export function buildPuzzleStats(stats) {
  const highest = Number(stats?.tactics?.highest?.rating);
  const lowest = Number(stats?.tactics?.lowest?.rating);

  return {
    highest: Number.isFinite(highest) && highest > 0 ? highest : null,
    lowest: Number.isFinite(lowest) && lowest > 0 ? lowest : null,
  };
}

/** The highest "best rating" across the four time classes. */
export function buildPeak(stats) {
  let peak = null;

  for (const def of CLASS_DEFS) {
    const value = Number(stats?.[def.statsKey]?.best?.rating);
    if (Number.isFinite(value) && value > 0 && (!peak || value > peak.rating)) {
      peak = { label: def.label, rating: value };
    }
  }

  return peak;
}
