import { useCallback, useEffect, useRef, useState } from 'react';
import { ChessComError, fetchArchiveGames, fetchArchives, isAbortError } from '../lib/chesscom.js';
import { formatArchiveLabel, normalizeApiGame } from '../lib/games.js';

const USERNAME_PATTERN = /^[A-Za-z0-9_-]{2,30}$/;
const MAX_EMPTY_MONTHS_TO_SKIP = 6;

const INITIAL_STATE = {
  username: '',
  archives: [],
  selectedArchive: null,
  games: [],
  status: 'idle',
  error: null,
  notice: null,
};

function errorMessage(error) {
  if (error instanceof ChessComError) return error.message;
  return 'Something went wrong while loading games from Chess.com. Try again.';
}

function sortNewestFirst(games) {
  return games.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0));
}

/**
 * Owns the Chess.com search state: archives, the selected month and its games.
 * Archives are always requested one at a time to avoid HTTP 429 rate limits.
 */
export function useChessComLibrary() {
  const [state, setState] = useState(INITIAL_STATE);
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);
  const cacheRef = useRef(new Map());
  const usernameRef = useRef('');

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const search = useCallback(async (rawUsername, { fresh = false } = {}) => {
    const username = String(rawUsername ?? '').trim().replace(/^@/, '');
    abortRef.current?.abort();
    const requestId = (requestIdRef.current += 1);
    const controller = new AbortController();
    abortRef.current = controller;
    cacheRef.current = new Map();
    usernameRef.current = username;

    if (!USERNAME_PATTERN.test(username)) {
      setState({
        ...INITIAL_STATE,
        username,
        status: 'error',
        error:
          'Enter a valid Chess.com username. Use 2–30 letters, numbers, underscores or hyphens.',
      });
      return;
    }

    setState({
      username,
      archives: [],
      selectedArchive: null,
      games: [],
      status: 'loading_archives',
      error: null,
      notice: null,
    });

    try {
      const archiveUrls = await fetchArchives(username, controller.signal, { fresh });
      if (requestId !== requestIdRef.current) return;

      if (!archiveUrls.length) {
        setState((prev) => ({
          ...prev,
          status: 'error',
          error: `No game archives were found for “${username}” on Chess.com.`,
        }));
        return;
      }

      // The API returns oldest first. Review the newest month first.
      const archives = [...archiveUrls].reverse();
      setState((prev) => ({ ...prev, archives, status: 'loading_games' }));

      const attempts = archives.slice(0, MAX_EMPTY_MONTHS_TO_SKIP);
      let chosenArchive = null;
      let chosenGames = [];

      for (const archiveUrl of attempts) {
        if (requestId !== requestIdRef.current) return;

        setState((prev) => ({ ...prev, selectedArchive: archiveUrl }));
        const rawGames = await fetchArchiveGames(archiveUrl, controller.signal, { fresh });
        if (requestId !== requestIdRef.current) return;

        const games = sortNewestFirst(
          rawGames.map((rawGame) => normalizeApiGame(rawGame, username)),
        );
        cacheRef.current.set(archiveUrl, games);
        chosenArchive = archiveUrl;
        chosenGames = games;

        if (games.length > 0) break;
      }

      if (requestId !== requestIdRef.current) return;

      const checkedCount = attempts.indexOf(chosenArchive) + 1;
      const monthLabel = formatArchiveLabel(chosenArchive);
      setState((prev) => ({
        ...prev,
        archives,
        selectedArchive: chosenArchive,
        games: chosenGames,
        status: 'ready',
        error: null,
        notice:
          chosenGames.length > 0
            ? null
            : checkedCount > 1
              ? `No games found in the latest ${checkedCount} months, including ${monthLabel}. Choose an older month from the list.`
              : `No games were played in ${monthLabel}. Choose an older month from the list.`,
      }));
    } catch (error) {
      if (isAbortError(error) || requestId !== requestIdRef.current) return;

      setState((prev) => ({
        ...prev,
        games: [],
        status: 'error',
        error: errorMessage(error),
        notice: null,
      }));
    }
  }, []);

  const selectArchive = useCallback(async (archiveUrl) => {
    if (!archiveUrl) return;

    abortRef.current?.abort();
    const requestId = (requestIdRef.current += 1);
    const controller = new AbortController();
    abortRef.current = controller;

    const cached = cacheRef.current.get(archiveUrl);
    if (cached) {
      setState((prev) => ({
        ...prev,
        selectedArchive: archiveUrl,
        games: cached,
        status: 'ready',
        error: null,
        notice: cached.length
          ? null
          : `No games were played in ${formatArchiveLabel(archiveUrl)}. Choose an older month from the list.`,
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      selectedArchive: archiveUrl,
      games: [],
      status: 'loading_games',
      error: null,
      notice: null,
    }));

    try {
      const rawGames = await fetchArchiveGames(archiveUrl, controller.signal);
      if (requestId !== requestIdRef.current) return;

      const games = sortNewestFirst(
        rawGames.map((rawGame) => normalizeApiGame(rawGame, usernameRef.current)),
      );
      cacheRef.current.set(archiveUrl, games);

      setState((prev) => ({
        ...prev,
        selectedArchive: archiveUrl,
        games,
        status: 'ready',
        error: null,
        notice: games.length
          ? null
          : `No games were played in ${formatArchiveLabel(archiveUrl)}. Choose an older month from the list.`,
      }));
    } catch (error) {
      if (isAbortError(error) || requestId !== requestIdRef.current) return;

      setState((prev) => ({
        ...prev,
        selectedArchive: archiveUrl,
        games: [],
        status: 'error',
        error: errorMessage(error),
        notice: null,
      }));
    }
  }, []);

  // Fetch the latest months again, past browser and server caches.
  const refresh = useCallback(() => {
    if (!usernameRef.current) return Promise.resolve();
    return search(usernameRef.current, { fresh: true });
  }, [search]);

  return { ...state, search, selectArchive, refresh };
}
