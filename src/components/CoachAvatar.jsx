/**
 * Coach avatar: a small local illustration of a friendly reviewer with glasses.
 * Drawn inline so no external photo is needed.
 */
export function CoachAvatar({ className = '' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id="coach-avatar-clip">
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>

      <g clipPath="url(#coach-avatar-clip)">
        <rect width="64" height="64" fill="#c7d5bf" />
        <circle cx="32" cy="26" r="22" fill="#e4ecdf" opacity="0.65" />

        {/* jacket, shirt, tie */}
        <path d="M6 64c2-15 12-21 26-21s24 6 26 21z" fill="#303b46" />
        <path d="M25 43l7 10 7-10z" fill="#f6f4ef" />
        <path d="M32 47l3 5-3 8-3-8z" fill="#81b64c" />

        {/* neck and head */}
        <rect x="26" y="37" width="12" height="10" rx="4" fill="#d9a27d" />
        <ellipse cx="32" cy="29" rx="12.5" ry="14.5" fill="#e8b58f" />

        {/* hair */}
        <path
          d="M19 27c0-10 5.5-16 13-16s13 5 13 14c-3-4-7.5-6-13-6-5 0-9.5 2-13 8z"
          fill="#3a2d26"
        />

        {/* glasses and eyes */}
        <circle cx="27" cy="30" r="4.6" fill="none" stroke="#2b2b2b" strokeWidth="1.8" />
        <circle cx="37" cy="30" r="4.6" fill="none" stroke="#2b2b2b" strokeWidth="1.8" />
        <path d="M31.6 30h.8" stroke="#2b2b2b" strokeWidth="1.8" />
        <circle cx="27" cy="30.5" r="1.3" fill="#2b2b2b" />
        <circle cx="37" cy="30.5" r="1.3" fill="#2b2b2b" />

        {/* smile */}
        <path
          d="M28 38c2.2 2 5.8 2 8 0"
          fill="none"
          stroke="#9a5f45"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>

      <circle cx="32" cy="32" r="31.5" fill="none" stroke="rgba(0, 0, 0, 0.18)" />
    </svg>
  );
}
