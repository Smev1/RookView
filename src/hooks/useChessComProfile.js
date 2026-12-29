import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChessComError,
  fetchArchiveGames,
  fetchArchives,
  fetchCountry,
  fetchPlayerProfile,
  fetchPlayerStats,
  isAbortError,
} from '../lib/chesscom.js';
import { formatArchiveLabel, normalizeApiGame } from '../lib/games.js';
import {
  USERNAME_PATTERN,
  countryCodeFromUrl,
  normalizeUsernameInput,
} from '../lib/profile.js';

const RECENT_GAME_LIMIT = 24;
const MIN_RECENT_GAMES = 12;
const MAX_ARCHIVE_MONTHS = 3;

const INITIAL_STATE = {
  username: '',
  profile: null,
  stats: null,
  country: null,
  games: [],
  archives: [],
  months: [],
  status: 'idle',
  error: null,
};

function errorMessage(error) {
  if (error instanceof ChessComError) return error.message;
  return 'Something went wrong while loading this Chess.com profile. Try again.';
}

/**
 * Loads one Chess.com profile: player info, lifetime stats, country and the newest
 * games (up to 24, stepping back up to three months when a month is empty).
 * Requests run one at a time after the first pair, to stay polite to the public API.
 */
export function useChessComProfile() {
  const [state, setState] = useState(INITIAL_STATE);
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);
  const usernameRef = useRef('');

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const load = useCallback(async (rawUsername) => {
    const username = normalizeUsernameInput(rawUsername);
    abortRef.current?.abort();
    const requestId = (requestIdRef.current += 1);
    const controller = new AbortController();
    abortRef.current = controller;
    usernameRef.current = username;

    if (!USERNAME_PATTERN.test(username)) {
      const message =
        'Enter a valid Chess.com username. Use 2–30 letters, numbers, underscores or hyphens.';
      setState({ ...INITIAL_STATE, username, status: 'error', error: message });
      return { ok: false, error: message };
    }

    setState({ ...INITIAL_STATE, username, status: 'loading' });

    try {
      const profile = await fetchPlayerProfile(username, controller.signal);
      if (requestId !== requestIdRef.current) return { ok: false, aborted: true };

      const canonical = String(profile?.username || username);
      usernameRef.current = canonical;
      const countryCode = countryCodeFromUrl(profile?.country);

      const [stats, country] = await Promise.all([
        fetchPlayerStats(canonical, controller.signal).catch((error) => {
          if (isAbortError(error)) throw error;
          return null;
        }),
        countryCode
          ? fetchCountry(countryCode, controller.signal).catch((error) => {
              if (isAbortError(error)) throw error;
              return null;
            })
          : Promise.resolve(null),
      ]);
      if (requestId !== requestIdRef.current) return { ok: false, aborted: true };

      const archiveUrls = await fetchArchives(canonical, controller.signal);
      if (requestId !== requestIdRef.current) return { ok: false, aborted: true };

      const newestFirst = [...archiveUrls].reverse();
      const games = [];
      const months = [];

      for (const archiveUrl of newestFirst.slice(0, MAX_ARCHIVE_MONTHS)) {
        if (games.length >= RECENT_GAME_LIMIT) break;

        const rawGames = await fetchArchiveGames(archiveUrl, controller.signal);
        if (requestId !== requestIdRef.current) return { ok: false, aborted: true };

        const ordered = [...rawGames].sort(
          (a, b) => (Number(b.end_time) || 0) - (Number(a.end_time) || 0),
        );
        months.push({
          url: archiveUrl,
          label: formatArchiveLabel(archiveUrl),
          count: rawGames.length,
        });

        const remaining = RECENT_GAME_LIMIT - games.length;
        games.push(
          ...ordered
            .slice(0, remaining)
            .map((rawGame) => normalizeApiGame(rawGame, canonical)),
        );

        if (games.length >= MIN_RECENT_GAMES) break;
      }

      if (requestId !== requestIdRef.current) return { ok: false, aborted: true };

      setState({
        username: canonical,
        profile,
        stats: stats || null,
        country: country || (countryCode ? { code: countryCode } : null),
        games,
        archives: archiveUrls,
        months,
        status: 'ready',
        error: null,
      });

      return { ok: true, username: canonical };
    } catch (error) {
      if (isAbortError(error) || requestId !== requestIdRef.current) {
        return { ok: false, aborted: true };
      }

      const message = errorMessage(error);
      setState((prev) => ({
        ...prev,
        games: [],
        months: [],
        status: 'error',
        error: message,
      }));
      return { ok: false, error: message };
    }
  }, []);

  const retry = useCallback(() => {
    if (usernameRef.current) return load(usernameRef.current);
    return Promise.resolve({ ok: false, aborted: false, error: 'No username to load.' });
  }, [load]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    requestIdRef.current += 1;
    usernameRef.current = '';
    setState(INITIAL_STATE);
  }, []);

  return { ...state, load, retry, reset };
}
