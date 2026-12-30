const API_BASE = 'https://api.chess.com/pub/player';
const REQUEST_TIMEOUT_MS = 30000;
const RATE_LIMIT_WAIT_MS = 2000;

export class ChessComError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ChessComError';
    this.code = code;
  }
}

export function isAbortError(error) {
  return error?.name === 'AbortError';
}

function abortError() {
  return new DOMException('The request was cancelled.', 'AbortError');
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }

    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);

    const onAbort = () => {
      cleanup();
      reject(abortError());
    };

    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Fetch JSON from Chess.com with a timeout and one polite retry for HTTP 429.
 * All errors are converted to ChessComError with a message that can be shown to the user.
 */
async function fetchChessComJson(
  url,
  { signal, notFoundMessage, rateLimitMessage, fresh = false } = {},
) {
  // `fresh` adds a throwaway query value to get past caches when the user asks for new games.
  const requestUrl = fresh ? `${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}` : url;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (signal?.aborted) throw abortError();

    const controller = new AbortController();
    const onAbort = () => controller.abort();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      let response;
      try {
        response = await fetch(requestUrl, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: controller.signal,
        });
      } catch {
        if (signal?.aborted) throw abortError();
        throw new ChessComError(
          'network',
          'Could not reach Chess.com. Check your internet connection and try again.',
        );
      }

      if (response.ok) {
        try {
          return await response.json();
        } catch {
          if (signal?.aborted) throw abortError();
          throw new ChessComError(
            'bad_response',
            'Chess.com returned an unreadable response. Try again.',
          );
        }
      }

      if (response.status === 404) {
        throw new ChessComError(
          'not_found',
          notFoundMessage || 'Chess.com could not find what you asked for.',
        );
      }

      if (response.status === 429) {
        if (attempt === 0) {
          await wait(RATE_LIMIT_WAIT_MS, signal);
          continue;
        }
        throw new ChessComError(
          'rate_limit',
          rateLimitMessage ||
            'Chess.com is rate-limiting requests. Wait a few seconds and try again.',
        );
      }

      if (response.status >= 500) {
        throw new ChessComError(
          'server',
          'Chess.com is having trouble right now. Try again in a moment.',
        );
      }

      throw new ChessComError(
        'http',
        `Chess.com returned an unexpected error (${response.status}). Try again.`,
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  throw new ChessComError('unknown', 'Could not load games from Chess.com. Try again.');
}

/** Fetch every monthly archive URL for a user. The API returns them oldest first. */
export async function fetchArchives(username, signal, { fresh = false } = {}) {
  const data = await fetchChessComJson(
    `${API_BASE}/${encodeURIComponent(username)}/games/archives`,
    {
      signal,
      fresh,
      notFoundMessage: `We could not find “${username}” on Chess.com. Check the spelling and try again.`,
    },
  );

  return Array.isArray(data?.archives) ? data.archives.filter((url) => typeof url === 'string') : [];
}

/** Fetch all games in one monthly archive. Archive URLs are requested one at a time. */
export async function fetchArchiveGames(archiveUrl, signal, { fresh = false } = {}) {
  const data = await fetchChessComJson(archiveUrl, {
    signal,
    fresh,
    notFoundMessage: 'That month’s archive is not available. Pick another month from the list.',
  });

  return Array.isArray(data?.games) ? data.games : [];
}

/** Fetch a Chess.com member profile. This also confirms that the username exists. */
export async function fetchPlayerProfile(username, signal) {
  return fetchChessComJson(`${API_BASE}/${encodeURIComponent(username)}`, {
    signal,
    notFoundMessage: `We could not find “${username}” on Chess.com. Check the spelling and try again.`,
  });
}

/** Fetch a Chess.com member's lifetime ratings and win/loss records. */
export async function fetchPlayerStats(username, signal) {
  return fetchChessComJson(`${API_BASE}/${encodeURIComponent(username)}/stats`, {
    signal,
    notFoundMessage: `Chess.com has no stats for “${username}”.`,
  });
}

/** Fetch a country record such as { code: 'US', name: 'United States' }. */
export async function fetchCountry(countryCode, signal) {
  return fetchChessComJson(
    `https://api.chess.com/pub/country/${encodeURIComponent(countryCode)}`,
    {
      signal,
      notFoundMessage: 'Country information is not available.',
    },
  );
}
