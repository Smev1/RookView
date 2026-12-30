import { useCallback, useEffect, useState } from 'react';
import { Castle, ChevronDown, ChevronLeft, LogIn } from 'lucide-react';
import { DEFAULT_DEPTH, DEPTH_OPTIONS } from './lib/analysis.js';
import { createGameFromPgn } from './lib/games.js';
import { WORKSPACE_GRID } from './lib/layout.js';
import {
  clearCachedUsername,
  readCachedUsername,
  writeCachedUsername,
} from './lib/session.js';
import { useChessComLibrary } from './hooks/useChessComLibrary.js';
import { useChessComProfile } from './hooks/useChessComProfile.js';
import { Landing } from './components/Landing.jsx';
import { ProfileView } from './components/ProfileView.jsx';
import { ReviewView } from './components/ReviewView.jsx';
import { SignIn } from './components/SignIn.jsx';
import { usernameInitial } from './lib/profile.js';

function Brand({ onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="RookView home"
      className="flex min-w-0 items-center gap-2 text-left focus-visible:ring-2 focus-visible:ring-white/60"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-green text-[#16220c]">
        <Castle size={18} strokeWidth={2.4} aria-hidden="true" />
      </span>
      <span
        className={`${
          compact ? 'hidden sm:inline' : 'inline'
        } font-display text-[1.3rem] font-bold leading-none tracking-[-0.03em] text-white`}
      >
        RookView
      </span>
    </button>
  );
}

function Header({
  view,
  depth,
  onDepthChange,
  onHome,
  onBack,
  backLabel = 'Back to games',
  username = '',
  onProfile,
  onSignIn,
}) {
  const inReview = view === 'review';
  const showSignIn = !username && view === 'browse';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          {inReview ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              title={backLabel}
              className="icon-button"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          ) : null}

          <Brand onClick={onHome} compact={inReview} />

          {inReview ? (
            <span className="ml-1 hidden items-center gap-2.5 text-xs font-medium text-white/40 md:inline-flex">
              <span className="h-4 w-px bg-white/15" aria-hidden="true" />
              Game Review
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-white/35 lg:inline-flex">
            <span className="size-1.5 rounded-full bg-green" aria-hidden="true" />
            Stockfish 19 Lite · local
          </span>

          <label
            htmlFor="engine-depth"
            className="hidden text-[11px] font-medium text-white/40 sm:block"
          >
            Depth
          </label>
          <div className="relative">
            <select
              id="engine-depth"
              value={depth}
              onChange={(event) => onDepthChange(Number(event.target.value))}
              title="Higher depth means stronger analysis and a longer wait"
              className="h-9 cursor-pointer appearance-none rounded-md border border-white/10 bg-panel-2 pl-3 pr-8 font-mono text-[11px] font-semibold text-white/90 outline-none transition-colors hover:border-white/20 focus:border-green focus:ring-2 focus:ring-green/25"
            >
              {DEPTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40"
              aria-hidden="true"
            />
          </div>

          {username ? (
            <button
              type="button"
              onClick={onProfile}
              aria-label={`Open profile for ${username}`}
              title="Open profile"
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md bg-[#3a3734] px-1.5 text-left transition-colors hover:bg-[#47433f] focus-visible:ring-2 focus-visible:ring-white/60 md:pr-3"
            >
              <span
                className="grid size-6 place-items-center rounded-full bg-green font-display text-[11px] font-bold text-[#16220c]"
                aria-hidden="true"
              >
                {usernameInitial(username)}
              </span>
              <span className="hidden max-w-[7.5rem] truncate text-xs font-semibold text-white/85 md:inline">
                @{username}
              </span>
            </button>
          ) : showSignIn ? (
            <button
              type="button"
              onClick={onSignIn}
              className="btn-green h-9 shrink-0 px-3 text-xs"
            >
              <LogIn size={14} aria-hidden="true" />
              Sign in
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export default function App() {
  const [session, setSession] = useState(() => readCachedUsername());
  const [view, setView] = useState(() => (readCachedUsername() ? 'profile' : 'signin'));
  const [activeGame, setActiveGame] = useState(null);
  const [reviewOrigin, setReviewOrigin] = useState('browse');
  const [depth, setDepth] = useState(DEFAULT_DEPTH);
  const library = useChessComLibrary();
  const profile = useChessComProfile();
  const { load: loadProfile, retry: retryProfile, reset: resetProfile } = profile;

  // A cached username opens the profile. The hook ignores stale requests when React re-runs this.
  useEffect(() => {
    const cached = readCachedUsername();
    if (cached) loadProfile(cached);
  }, [loadProfile]);

  const openReview = useCallback((game, origin) => {
    if (!game || game.unsupported) return;
    setActiveGame(game);
    setReviewOrigin(origin);
    setView('review');
    window.scrollTo(0, 0);
  }, []);

  const handleReviewFromBrowse = useCallback(
    (game) => openReview(game, 'browse'),
    [openReview],
  );

  const handleReviewFromProfile = useCallback(
    (game) => openReview(game, 'profile'),
    [openReview],
  );

  const handlePaste = useCallback((pgn) => {
    try {
      const game = createGameFromPgn(pgn);
      setActiveGame(game);
      setReviewOrigin('browse');
      setView('review');
      window.scrollTo(0, 0);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error?.message || 'This PGN could not be read. Check it and try again.',
      };
    }
  }, []);

  const handleBack = useCallback(() => {
    setView(reviewOrigin === 'profile' && session ? 'profile' : 'browse');
    window.scrollTo(0, 0);
  }, [reviewOrigin, session]);

  const handleHome = useCallback(() => {
    setView(session ? 'profile' : 'signin');
    window.scrollTo(0, 0);
  }, [session]);

  const handleOpenProfile = useCallback(() => {
    if (!session) return;
    setView('profile');
    window.scrollTo(0, 0);
  }, [session]);

  const handleOpenSignIn = useCallback(() => {
    setView('signin');
    window.scrollTo(0, 0);
  }, []);

  const handleBrowse = useCallback(() => {
    setView('browse');
    window.scrollTo(0, 0);
  }, []);

  const handleSignIn = useCallback(
    async (rawUsername) => {
      const result = await loadProfile(rawUsername);
      if (result?.ok) {
        writeCachedUsername(result.username);
        setSession(result.username);
        setReviewOrigin('profile');
        setView('profile');
        window.scrollTo(0, 0);
      }
      return result;
    },
    [loadProfile],
  );

  const handleSignOut = useCallback(() => {
    clearCachedUsername();
    setSession('');
    resetProfile();
    setActiveGame(null);
    setReviewOrigin('browse');
    setView('signin');
    window.scrollTo(0, 0);
  }, [resetProfile]);

  const handleRetryProfile = useCallback(() => {
    retryProfile();
  }, [retryProfile]);

  const handleRetryLibrary = useCallback(() => {
    if (!library.username) return;
    if (library.archives.length > 0 && library.selectedArchive) {
      library.selectArchive(library.selectedArchive);
    } else {
      library.search(library.username);
    }
  }, [library]);

  const showingReview = view === 'review' && Boolean(activeGame);
  const effectiveView = showingReview ? 'review' : view;
  const profileUsername = profile.username || session;

  return (
    <div className="relative min-h-screen">
      <Header
        view={effectiveView}
        depth={depth}
        onDepthChange={setDepth}
        onHome={handleHome}
        onBack={handleBack}
        backLabel={reviewOrigin === 'profile' ? 'Back to profile' : 'Back to games'}
        username={profileUsername}
        onProfile={handleOpenProfile}
        onSignIn={handleOpenSignIn}
      />

      <main className="mx-auto w-full max-w-[1280px] px-4 py-4 sm:px-6">
        {showingReview ? (
          <div className={WORKSPACE_GRID}>
            <ReviewView
              key={activeGame.id}
              game={activeGame}
              depth={depth}
              onBack={handleBack}
            />
          </div>
        ) : view === 'profile' && session ? (
          <ProfileView
            key={profileUsername}
            username={profileUsername}
            profile={profile.profile}
            stats={profile.stats}
            country={profile.country}
            games={profile.games}
            months={profile.months}
            status={profile.status}
            error={profile.error}
            onRetry={handleRetryProfile}
            onSignOut={handleSignOut}
            onBrowse={handleBrowse}
            onReview={handleReviewFromProfile}
          />
        ) : view === 'browse' ? (
          <Landing
            library={library}
            depth={depth}
            onSearch={library.search}
            onPaste={handlePaste}
            onReview={handleReviewFromBrowse}
            onRetry={handleRetryLibrary}
            onRefresh={library.refresh}
          />
        ) : (
          <SignIn
            loading={profile.status === 'loading'}
            onSignIn={handleSignIn}
            onBrowse={handleBrowse}
          />
        )}
      </main>
    </div>
  );
}
