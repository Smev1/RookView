import { parseGame } from './analysis.js';

const DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
  'draw',
]);
const TIME_CLASSES = ['Bullet', 'Blitz', 'Rapid', 'Daily'];
const ALLOWED_VARIANTS = new Set(['standard', 'chess', 'from position', 'standard chess']);

/** Read PGN tag pairs without loading the full game. */
export function parsePgnHeaders(pgn) {
  const headers = {};
  const regex = /^\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm;
  let match;
  const text = String(pgn ?? '').replace(/^\uFEFF/, '');

  while ((match = regex.exec(text))) {
    headers[match[1]] = match[2].replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }

  return headers;
}

function parseRating(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!/^\d{2,5}$/.test(text)) return null;
  return Number(text);
}

function parseAccuracy(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 100) return null;
  return number;
}

/** Count half-moves in a PGN mainline. Headers, comments and variations are ignored. */
export function countPgnPlies(pgn) {
  let text = String(pgn ?? '').replace(/^\[[^\]]*\]\s*$/gm, ' ');
  text = text.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');

  let previous;
  do {
    previous = text;
    text = text.replace(/\([^()]*\)/g, ' ');
  } while (text !== previous);

  text = text
    .replace(/\$\d+/g, ' ')
    .replace(/\b(?:1-0|0-1|1\/2-1\/2|\*)\b/g, ' ')
    .replace(/\d+\.(?:\.\.)?/g, ' ');

  return text.split(/\s+/).filter((token) => /[A-Za-z]/.test(token)).length;
}

function parseHeaderDate(headers) {
  const rawDate = headers.UTCDate || headers.Date;
  if (!rawDate) return null;

  const dateParts = rawDate.split('.').map(Number);
  if (
    dateParts.length < 3 ||
    dateParts.slice(0, 3).some((part) => !Number.isFinite(part) || part <= 0) ||
    dateParts[1] > 12 ||
    dateParts[2] > 31
  ) {
    return null;
  }

  let timeParts = null;
  if (headers.UTCTime) {
    const parts = headers.UTCTime.split(':').map(Number);
    if (parts.length >= 2 && parts.every(Number.isFinite)) timeParts = parts;
  }

  // With a time, the headers are UTC and the date shows in the viewer's local time.
  // A date alone has no time zone, so keep it as a local calendar date.
  if (timeParts) {
    const [hours = 0, minutes = 0, seconds = 0] = timeParts;
    return Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2], hours, minutes, seconds);
  }

  return new Date(dateParts[0], dateParts[1] - 1, dateParts[2]).getTime();
}

/** Convert an archive URL such as .../games/2026/12 into "December 2026". */
export function formatArchiveLabel(archiveUrl) {
  const match = String(archiveUrl || '').match(/\/games\/(\d{4})\/(\d{1,2})/);
  if (!match) return 'Selected month';

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatShortDate(timestamp) {
  if (!timestamp) return 'Unknown date';

  // Show the date in the viewer's own time zone, so it matches the day they played.
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

function formatFallbackDate(headers) {
  const rawDate = headers.UTCDate || headers.Date;
  if (!rawDate) return 'Unknown date';

  const parts = rawDate
    .split('.')
    .filter((part) => part && part !== '??');
  return parts.length ? parts.join('-') : 'Unknown date';
}

export function timeClassFromTimeControl(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return 'Rapid';
  if (value.includes('/')) return 'Daily';

  const [baseRaw, incrementRaw] = value.split('+');
  const base = Number(baseRaw);
  const increment = Number(incrementRaw || 0);
  if (!Number.isFinite(base)) return 'Rapid';

  // Estimate the length of a 40-move game to separate bullet, blitz and rapid.
  const estimate = base + 40 * (Number.isFinite(increment) ? increment : 0);
  if (estimate < 180) return 'Bullet';
  if (estimate < 600) return 'Blitz';
  return 'Rapid';
}

export function formatTimeClass(value) {
  const normalized = String(value ?? '').toLowerCase();
  return TIME_CLASSES.find((item) => item.toLowerCase() === normalized) || 'Rapid';
}

export function formatTimeControl(raw, timeClass) {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (timeClass === 'Daily' || value.includes('/')) return 'Daily';

  const [baseRaw, incrementRaw] = value.split('+');
  const base = Number(baseRaw);
  if (!Number.isFinite(base)) return value;

  const increment = Number(incrementRaw || 0);
  const baseMinutes = base % 60 === 0 ? String(base / 60) : (base / 60).toFixed(1);
  return `${baseMinutes}+${Number.isFinite(increment) ? increment : 0}`;
}

function resultLabelFromHeaders(result) {
  switch (String(result ?? '').trim()) {
    case '1-0':
      return '1-0';
    case '0-1':
      return '0-1';
    case '1/2-1/2':
      return '½–½';
    default:
      return null;
  }
}

function resultForColor(resultLabel, color) {
  if (resultLabel === '1-0') return color === 'w' ? 'win' : 'loss';
  if (resultLabel === '0-1') return color === 'w' ? 'loss' : 'win';
  if (resultLabel === '½–½') return 'draw';
  return null;
}

function resultFromApi(apiValue, fallbackLabel, color) {
  const value = String(apiValue ?? '').toLowerCase();

  if (value === 'win') return 'win';
  if (DRAW_RESULTS.has(value)) return 'draw';
  if (value === 'aborted') return 'aborted';
  if (value) return 'loss';

  return resultForColor(fallbackLabel, color) || 'unknown';
}

function labelFromApiResults(whiteResult, blackResult) {
  if (whiteResult === 'win') return '1-0';
  if (blackResult === 'win') return '0-1';
  if (whiteResult === 'draw' && blackResult === 'draw') return '½–½';
  return null;
}

function extractOpening(headers) {
  if (headers.Opening) return headers.Opening;

  const ecoUrl = headers.ECOUrl;
  if (!ecoUrl) return '';

  try {
    const slug = decodeURIComponent(String(ecoUrl).split('/').pop() || '');
    return slug
      .replace(/\.\.\..*$/, '')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  } catch {
    return '';
  }
}

function isSupportedVariant(rules, headers) {
  const ruleValue = String(rules || '').toLowerCase();
  if (ruleValue && ruleValue !== 'chess' && ruleValue !== 'standard') return false;

  const variant = String(headers.Variant || '').toLowerCase();
  return !variant || ALLOWED_VARIANTS.has(variant);
}

/** Convert one game from the Chess.com published-data API into the app's game shape. */
export function normalizeApiGame(apiGame, searchedUsername) {
  const pgn = apiGame.pgn || '';
  const headers = parsePgnHeaders(pgn);
  const whiteName = apiGame.white?.username || headers.White || 'White';
  const blackName = apiGame.black?.username || headers.Black || 'Black';
  const headerLabel = resultLabelFromHeaders(headers.Result);

  const whiteResult = resultFromApi(apiGame.white?.result, headerLabel, 'w');
  const blackResult = resultFromApi(apiGame.black?.result, headerLabel, 'b');
  const resultLabel = headerLabel || labelFromApiResults(whiteResult, blackResult);

  const rawTime = String(apiGame.time_control || headers.TimeControl || '');
  const hasApiClass = TIME_CLASSES.some(
    (item) => item.toLowerCase() === String(apiGame.time_class || '').toLowerCase(),
  );
  const timeClass = hasApiClass
    ? formatTimeClass(apiGame.time_class)
    : timeClassFromTimeControl(rawTime);
  const timeControlLabel = formatTimeControl(rawTime, timeClass);

  const playedAt = apiGame.end_time
    ? Number(apiGame.end_time) * 1000
    : parseHeaderDate(headers);
  const rules = apiGame.rules || headers.Variant || 'chess';
  const plies = countPgnPlies(pgn);
  const searched = String(searchedUsername).toLowerCase();
  const userColor =
    String(whiteName).toLowerCase() === searched
      ? 'w'
      : String(blackName).toLowerCase() === searched
        ? 'b'
        : 'w';

  return {
    id: apiGame.uuid || apiGame.url || `${whiteName}-${blackName}-${playedAt ?? pgn.length}`,
    source: 'chesscom',
    pgn,
    url: apiGame.url || headers.Link || null,
    white: {
      username: whiteName,
      rating: Number.isFinite(Number(apiGame.white?.rating))
        ? Number(apiGame.white.rating)
        : parseRating(headers.WhiteElo),
      result: whiteResult,
    },
    black: {
      username: blackName,
      rating: Number.isFinite(Number(apiGame.black?.rating))
        ? Number(apiGame.black.rating)
        : parseRating(headers.BlackElo),
      result: blackResult,
    },
    resultLabel,
    timeClass,
    timeControlLabel,
    timeControlRaw: rawTime,
    playedAt,
    dateLabel: formatShortDate(playedAt),
    event: headers.Event || 'Chess.com game',
    eco: headers.ECO || '',
    opening: extractOpening(headers),
    accuracy: {
      w: parseAccuracy(apiGame.accuracies?.white),
      b: parseAccuracy(apiGame.accuracies?.black),
    },
    moveCount: plies > 0 ? Math.ceil(plies / 2) : null,
    rules,
    unsupported: !isSupportedVariant(rules, headers),
    userColor,
    perspectiveName: userColor === 'w' ? whiteName : blackName,
  };
}

/** Validate and normalize a PGN pasted by the user. Throws Error with a clear message. */
export function createGameFromPgn(pgn) {
  const parsed = parseGame(pgn);
  const headers = parsed.headers;
  const cleanPgn = String(pgn).trim();

  const whiteName = headers.White?.trim() || 'White';
  const blackName = headers.Black?.trim() || 'Black';
  const resultLabel = resultLabelFromHeaders(headers.Result);
  const whiteResult = resultForColor(resultLabel, 'w') || 'unknown';
  const blackResult = resultForColor(resultLabel, 'b') || 'unknown';
  const rawTime = String(headers.TimeControl || '');
  const timeClass = timeClassFromTimeControl(rawTime);
  const playedAt = parseHeaderDate(headers);

  return {
    id: `pgn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    source: 'pgn',
    pgn: cleanPgn,
    url: headers.Link || null,
    white: {
      username: whiteName,
      rating: parseRating(headers.WhiteElo),
      result: whiteResult,
    },
    black: {
      username: blackName,
      rating: parseRating(headers.BlackElo),
      result: blackResult,
    },
    resultLabel,
    timeClass,
    timeControlLabel: formatTimeControl(rawTime, timeClass),
    timeControlRaw: rawTime,
    playedAt,
    dateLabel: playedAt ? formatShortDate(playedAt) : formatFallbackDate(headers),
    event: headers.Event || 'Pasted PGN',
    eco: headers.ECO || '',
    opening: extractOpening(headers),
    rules: 'chess',
    unsupported: false,
    userColor: 'w',
    perspectiveName: whiteName,
  };
}

/** The searched player, their opponent and the result from the searched player's side. */
export function getPerspective(game) {
  const color = game.userColor === 'b' ? 'b' : 'w';
  const me = color === 'w' ? game.white : game.black;
  const opponent = color === 'w' ? game.black : game.white;

  return {
    color,
    me,
    opponent,
    result: me.result,
    opponentRating: opponent.rating,
  };
}
