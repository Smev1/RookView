import { useState } from 'react';
import { AlertCircle, LoaderCircle, LogIn, Search } from 'lucide-react';
import { USERNAME_PATTERN, normalizeUsernameInput } from '../lib/profile.js';
import { DefaultPawnAvatar } from './DefaultAvatar.jsx';

const CARD = 'rounded-lg border border-white/[0.06] bg-panel-2';

/**
 * Local sign in: a Chess.com username saved by the browser. No password is sent.
 * A successful sign in loads the profile before the cached name is saved.
 */
export function SignIn({ onSignIn, onBrowse, loading = false }) {
  const [username, setUsername] = useState('');
  const [localError, setLocalError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    setLocalError('');
    const value = normalizeUsernameInput(username);

    if (!value) {
      setLocalError('Type your Chess.com username to sign in.');
      return;
    }

    if (!USERNAME_PATTERN.test(value)) {
      setLocalError('Use 2–30 letters, numbers, underscores or hyphens.');
      return;
    }

    const result = await onSignIn(value);
    if (!result?.ok && !result?.aborted) {
      setLocalError(result?.error || 'Could not sign in. Check the username and try again.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[600px] px-1 py-5 sm:py-12">
      <section className={`${CARD} p-5 sm:p-8`} aria-label="Sign in">
        <div className="flex items-start gap-4">
          <DefaultPawnAvatar className="hidden size-20 sm:block" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a3d670]">
              Local sign in
            </p>
            <h1 className="mt-1.5 font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[32px]">
              Sign in with Chess.com
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-white/50">
              Type your Chess.com username. RookView saves it in this browser and opens your
              profile next time. No password is needed.
            </p>
          </div>
        </div>

        <form className="mt-6" onSubmit={handleSubmit} noValidate>
          <label
            htmlFor="signin-username"
            className="text-xs font-semibold text-white/60"
          >
            Chess.com username
          </label>
          <div className="relative mt-2">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-white/30"
              aria-hidden="true"
            >
              @
            </span>
            <input
              id="signin-username"
              type="text"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (localError) setLocalError('');
              }}
              placeholder="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              disabled={loading}
              className="h-11 w-full rounded-md border border-white/10 bg-well pl-8 pr-3.5 text-sm font-medium text-white outline-none transition placeholder:text-white/25 focus:border-green focus:ring-2 focus:ring-green/25 disabled:opacity-60"
            />
          </div>

          {localError ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-md border border-[#fa412d]/40 bg-[#fa412d]/10 px-3 py-2.5 text-xs font-medium leading-relaxed text-[#ff9a8c]"
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{localError}</span>
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="btn-green mt-4 h-11 w-full text-sm sm:w-auto sm:px-6"
          >
            {loading ? (
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <LogIn size={15} aria-hidden="true" />
            )}
            {loading ? 'Loading profile…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 flex flex-col gap-3 border-t border-white/[0.07] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onBrowse}
            disabled={loading}
            className="inline-flex items-center gap-1.5 self-start px-0.5 py-1 text-xs font-semibold text-[#a3d670] underline decoration-[#a3d670]/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white/50 focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-50"
          >
            <Search size={13} aria-hidden="true" />
            Browse games without signing in
          </button>
          <span className="text-[11px] text-white/30">Uses public Chess.com data.</span>
        </div>
      </section>
    </div>
  );
}
