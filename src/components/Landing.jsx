import { useRef } from 'react';
import { Chessboard } from 'react-chessboard';
import {
  BOARD_DARK,
  BOARD_LIGHT,
  BOARD_NOTATION,
} from '../lib/boardTheme.js';
import { WORKSPACE_GRID } from '../lib/layout.js';
import { EvalBar, PlayerBar } from './BoardStage.jsx';
import { GameLibrary } from './GameLibrary.jsx';
import { GameReviewPanel } from './GameReviewPanel.jsx';
import { SearchPanel } from './SearchPanel.jsx';

const PREVIEW_FEN = 'r1bqk2r/pppp1ppp/2n5/8/2BPn3/2b2N2/PP3PPP/R1BQ1RK1 w kq - 0 9';
const PREVIEW_HIGHLIGHT =
  'linear-gradient(rgba(47, 181, 224, 0.55), rgba(47, 181, 224, 0.55))';
const PREVIEW_ARROW = '#2fb5e0';
const PREVIEW_EVAL = { cp: -40, mate: null };

const PREVIEW_OPTIONS = {
  id: 'landing-preview-board',
  position: PREVIEW_FEN,
  boardOrientation: 'white',
  allowDragging: false,
  allowDrawingArrows: false,
  showNotation: true,
  showAnimations: false,
  arrows: [{ startSquare: 'd4', endSquare: 'd5', color: PREVIEW_ARROW }],
  squareStyles: {
    d4: { backgroundImage: PREVIEW_HIGHLIGHT },
    d5: { backgroundImage: PREVIEW_HIGHLIGHT },
  },
  darkSquareStyle: { backgroundColor: BOARD_DARK },
  lightSquareStyle: { backgroundColor: BOARD_LIGHT },
  ...BOARD_NOTATION,
};

const PREVIEW_TOP_PLAYER = {
  color: 'b',
  name: 'Black',
  rating: '',
  isYou: false,
  captured: [],
  materialDiff: 0,
  isTurn: false,
};

const PREVIEW_BOTTOM_PLAYER = {
  color: 'w',
  name: 'White',
  rating: '',
  isYou: false,
  captured: [],
  materialDiff: 0,
  isTurn: true,
};

function PreviewBoard() {
  return (
    <figure className="mx-auto mt-4 w-full max-w-[680px] xl:mx-0">
      <PlayerBar player={PREVIEW_TOP_PLAYER} clockLabel="Depth 14" />

      <div className="flex items-stretch gap-2 sm:gap-2.5">
        <EvalBar evaluation={PREVIEW_EVAL} exploring={false} />
        <div className="relative aspect-square min-w-0 flex-1 overflow-hidden rounded-[3px] border-2 border-[#1b1a18] bg-[#1b1a18]">
          <Chessboard options={PREVIEW_OPTIONS} />
        </div>
      </div>

      <PlayerBar player={PREVIEW_BOTTOM_PLAYER} clockLabel="Best 9.d5" />

      <figcaption className="mt-1 px-1 text-center text-[11px] leading-relaxed text-white/35 sm:text-left">
        Sample position, not a real game: eval −0.40 for White, best move 9.d5 at depth 14.
      </figcaption>
    </figure>
  );
}

export function Landing({ library, depth, onSearch, onPaste, onReview, onRetry, onRefresh }) {
  const libraryRef = useRef(null);
  const searchRef = useRef(null);
  const inputRef = useRef(null);

  const busy = library.status === 'loading_archives' || library.status === 'loading_games';
  const hasLibrary = library.status !== 'idle';
  const ready = library.status === 'ready';

  const handleSearch = (username) => {
    onSearch(username);
    window.setTimeout(() => {
      libraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleRailAction = () => {
    if (ready) {
      libraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    inputRef.current?.focus({ preventScroll: true });
  };

  let actionLabel = 'Find a Game';
  let actionBusy = false;
  let actionDisabled = false;

  if (busy) {
    actionLabel = 'Loading Games…';
    actionBusy = true;
    actionDisabled = true;
  } else if (ready) {
    actionLabel = 'Pick a Game';
  }

  let coachText;
  if (busy) {
    coachText = 'Looking through the Chess.com archive for your games…';
  } else if (library.status === 'error') {
    coachText = 'I need a valid Chess.com username before I can review a game. Check the name and try again.';
  } else if (ready) {
    coachText = 'Pick a game from the list. I will review every move and point out the ones that mattered.';
  } else {
    coachText = 'Type a Chess.com username, pick a game, and I will review every move for you.';
  }

  return (
    <>
      <h1 className="sr-only">RookView: local Chess.com game review</h1>

      <div className={WORKSPACE_GRID}>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <div ref={searchRef} className="scroll-mt-[72px]">
          <SearchPanel
            loading={busy}
            defaultUsername={library.username}
            onSearch={handleSearch}
            onAnalyzePgn={onPaste}
            inputRef={inputRef}
          />
        </div>

        {hasLibrary ? (
          <section
            id="library"
            ref={libraryRef}
            className="mt-4 scroll-mt-[72px]"
            aria-live="polite"
          >
            <GameLibrary
              username={library.username}
              archives={library.archives}
              selectedArchive={library.selectedArchive}
              games={library.games}
              status={library.status}
              error={library.error}
              notice={library.notice}
              onSelectArchive={library.selectArchive}
              onReview={onReview}
              onRetry={onRetry}
              onRefresh={onRefresh}
            />
          </section>
        ) : (
          <PreviewBoard />
        )}
        </div>

        <aside
          className="rail-sticky min-w-0 lg:col-start-2 lg:row-start-1"
          aria-label="Game Review"
        >
          <GameReviewPanel
            game={null}
            report={null}
            coachText={coachText}
            depth={depth}
            actionLabel={actionLabel}
            onAction={handleRailAction}
            actionBusy={actionBusy}
            actionDisabled={actionDisabled}
          />
        </aside>
      </div>
    </>
  );
}
