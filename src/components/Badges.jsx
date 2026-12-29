import { Clock3 } from 'lucide-react';

const RESULT_STYLES = {
  win: {
    label: 'Win',
    className: 'bg-green/15 text-[#a3d670]',
  },
  loss: {
    label: 'Loss',
    className: 'bg-[#fa412d]/15 text-[#ff9385]',
  },
  draw: {
    label: 'Draw',
    className: 'bg-white/10 text-white/70',
  },
  aborted: {
    label: 'Aborted',
    className: 'bg-white/5 text-white/40',
  },
  unknown: {
    label: 'Unfinished',
    className: 'bg-white/5 text-white/40',
  },
};

/** A small result tag for the dark game list. */
export function ResultBadge({ result, className = '' }) {
  const style = RESULT_STYLES[result] || RESULT_STYLES.unknown;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.06em] ${style.className} ${className}`}
    >
      {style.label}
    </span>
  );
}

export function TimeBadge({ timeClass, timeControlLabel, className = '' }) {
  const showControl = timeControlLabel && timeControlLabel !== timeClass;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-white/55 ${className}`}
    >
      <Clock3 size={12} className="text-white/35" aria-hidden="true" />
      <span>{timeClass}</span>
      {showControl ? <span className="text-white/30">/ {timeControlLabel}</span> : null}
    </span>
  );
}
