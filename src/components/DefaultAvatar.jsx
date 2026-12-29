import { useId, useState } from 'react';

/** Grey pawn placeholder in a light square, like a default Chess.com avatar. */
export function DefaultPawnAvatar({ className = '' }) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <span
      className={`block shrink-0 overflow-hidden rounded-md bg-[#dcdcdc] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 96 96" className="size-full" focusable="false">
        <defs>
          <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e8e8e8" />
            <stop offset="100%" stopColor="#c9c9c9" />
          </linearGradient>
          <linearGradient id={`pawn-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c4c4c4" />
            <stop offset="100%" stopColor="#8d8d8d" />
          </linearGradient>
        </defs>
        <rect width="96" height="96" fill={`url(#bg-${id})`} />
        <g fill={`url(#pawn-${id})`}>
          <circle cx="48" cy="27" r="13" />
          <path d="M38 38h20l-4 16H42z" />
          <path d="M34 54h28c9 6 14 13 15 23H19c1-10 6-17 15-23z" />
          <rect x="16" y="77" width="64" height="9" rx="3" />
        </g>
      </svg>
    </span>
  );
}

/** Real Chess.com avatar when available; falls back to the grey pawn. */
export function ProfileAvatar({ src, className = '' }) {
  const [failure, setFailure] = useState({ src: '', failed: false });
  const failed = failure.failed && failure.src === src;

  if (!src || failed) return <DefaultPawnAvatar className={className} />;

  return (
    <span className={`block shrink-0 overflow-hidden rounded-md bg-[#3a3734] ${className}`}>
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className="size-full object-cover"
        onError={() => setFailure({ src, failed: true })}
      />
    </span>
  );
}
