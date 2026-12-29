import { useId, useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  ClipboardPaste,
  LoaderCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_PGN } from '../lib/sample.js';

export function SearchPanel({
  loading = false,
  defaultUsername = '',
  onSearch,
  onAnalyzePgn,
  inputRef = null,
}) {
  const inputId = useId();
  const textareaId = useId();
  const [tab, setTab] = useState('chesscom');
  const [username, setUsername] = useState(defaultUsername);
  const [pgn, setPgn] = useState('');
  const [localError, setLocalError] = useState('');

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setLocalError('');
  };

  const handleSearch = (event) => {
    event.preventDefault();
    setLocalError('');

    if (!username.trim()) {
      setLocalError('Enter a Chess.com username to load games.');
      return;
    }

    onSearch(username);
  };

  const handlePgnSubmit = (event) => {
    event.preventDefault();
    setLocalError('');

    if (!pgn.trim()) {
      setLocalError('Paste a PGN before you analyze.');
      return;
    }

    const result = onAnalyzePgn(pgn);
    if (result?.error) setLocalError(result.error);
  };

  const tabClass = (value) => {
    const base =
      'inline-flex items-center gap-1.5 border-b-2 px-0.5 pb-2.5 pt-1 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-white/60';

    return tab === value
      ? `${base} border-green text-white`
      : `${base} border-transparent text-white/45 hover:text-white/80`;
  };

  return (
    <div className="rounded-lg border border-white/[0.06] bg-panel p-3">
      <div
        role="tablist"
        aria-label="Game source"
        className="flex items-center gap-5 border-b border-white/[0.08] px-1"
      >
        <button
          type="button"
          role="tab"
          id={`${inputId}-tab-chesscom`}
          aria-selected={tab === 'chesscom'}
          aria-controls={`${inputId}-panel-chesscom`}
          className={tabClass('chesscom')}
          onClick={() => switchTab('chesscom')}
        >
          <Search size={14} aria-hidden="true" />
          Chess.com
        </button>
        <button
          type="button"
          role="tab"
          id={`${inputId}-tab-pgn`}
          aria-selected={tab === 'pgn'}
          aria-controls={`${inputId}-panel-pgn`}
          className={tabClass('pgn')}
          onClick={() => switchTab('pgn')}
        >
          <ClipboardPaste size={14} aria-hidden="true" />
          Paste PGN
        </button>
      </div>

      {tab === 'chesscom' ? (
        <form
          id={`${inputId}-panel-chesscom`}
          role="tabpanel"
          aria-labelledby={`${inputId}-tab-chesscom`}
          className="mt-3"
          onSubmit={handleSearch}
          noValidate
        >
          <label htmlFor={inputId} className="sr-only">
            Chess.com username
          </label>
          <div className="relative flex items-center">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 text-white/35"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (localError) setLocalError('');
              }}
              placeholder="Chess.com username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={loading}
              className="h-11 w-full rounded-md border border-white/10 bg-well pl-10 pr-[7.25rem] text-sm font-medium text-white outline-none transition placeholder:text-white/30 focus:border-green focus:ring-2 focus:ring-green/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label={loading ? 'Loading games' : 'Load games'}
              title={loading ? 'Loading games' : 'Load games'}
              className="absolute right-1.5 top-1/2 inline-flex h-8 -translate-y-1/2 items-center justify-center gap-1.5 rounded-md bg-green px-3.5 text-[13px] font-bold text-white shadow-[0_2px_0_#4e7d29] transition-colors hover:bg-green-bright focus-visible:ring-2 focus-visible:ring-white/80 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Search size={14} aria-hidden="true" />
              )}
              <span>{loading ? 'Loading' : 'Load games'}</span>
            </button>
          </div>
          <p className="mt-2 px-1 text-[11px] text-white/35">
            Newest month first. Older months sit in the dropdown.
          </p>
        </form>
      ) : (
        <form
          id={`${inputId}-panel-pgn`}
          role="tabpanel"
          aria-labelledby={`${inputId}-tab-pgn`}
          className="mt-3"
          onSubmit={handlePgnSubmit}
          noValidate
        >
          <label htmlFor={textareaId} className="sr-only">
            PGN game score
          </label>
          <textarea
            id={textareaId}
            value={pgn}
            onChange={(event) => {
              setPgn(event.target.value);
              if (localError) setLocalError('');
            }}
            rows={5}
            placeholder={'[Event "My game"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 ...'}
            spellCheck={false}
            disabled={loading}
            className="scroll-area block min-h-[132px] w-full resize-y rounded-md border border-white/10 bg-well px-3.5 py-3 font-mono text-xs leading-relaxed text-white outline-none transition placeholder:text-white/25 focus:border-green focus:ring-2 focus:ring-green/25 disabled:opacity-60"
          />
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setPgn(SAMPLE_PGN);
                setLocalError('');
              }}
              className="inline-flex items-center gap-1.5 px-0.5 py-1.5 text-xs font-semibold text-[#a3d670] underline decoration-[#a3d670]/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white/50 focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-50"
            >
              <Sparkles size={12} aria-hidden="true" />
              Load sample game
            </button>
            <button type="submit" disabled={loading} className="btn-green h-9 px-4 text-[13px]">
              {loading ? (
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <ChevronRight size={14} aria-hidden="true" />
              )}
              Analyze game
            </button>
          </div>
        </form>
      )}

      {localError ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-md border border-[#fa412d]/40 bg-[#fa412d]/10 px-3 py-2.5 text-xs font-medium leading-relaxed text-[#ff9a8c]"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{localError}</span>
        </p>
      ) : null}
    </div>
  );
}
