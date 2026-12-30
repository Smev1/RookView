import { useEffect, useMemo, useRef } from 'react';
import { BAD_CLASSIFICATIONS } from '../lib/analysis.js';
import { CLASS_UI } from '../lib/classUi.js';

function MoveButton({ move, index, selected, onSelect, buttonRef }) {
  const ui = CLASS_UI[move.classification];
  const isBadMove = BAD_CLASSIFICATIONS.includes(move.classification);
  const moveNumber = Math.floor(index / 2) + 1;
  const suffix = index % 2 === 0 ? '.' : '…';

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => onSelect(index)}
      aria-label={`Move ${moveNumber}${suffix} ${move.san}, ${ui.label}${
        move.clock ? `, ${move.clock} left` : ''
      }`}
      aria-current={selected ? 'true' : undefined}
      title={`${ui.label}${isBadMove ? ` (−${move.lossPawns.toFixed(1)})` : ''}${
        move.clock ? ` · ${move.clock} left` : ''
      }`}
      className={`flex min-w-0 items-center gap-1.5 rounded px-2 py-1.5 text-left transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-white/60 ${
        selected ? 'bg-[#46423e] text-white' : 'text-white/70 hover:bg-white/[0.06] hover:text-white'
      }`}
    >
      <ui.Icon
        size={13}
        strokeWidth={2.4}
        className="shrink-0"
        style={{ color: ui.hex }}
        aria-hidden="true"
      />
      <span className="truncate font-mono text-xs font-medium">{move.san}</span>
      {move.clock ? (
        <span className="ml-auto shrink-0 font-mono text-[10px] tabular-nums text-white/40">
          {move.clock}
        </span>
      ) : null}
    </button>
  );
}

/** Scrollable two-column scoresheet under the board. Clicking a move jumps to it. */
export function MoveList({ moves, selectedIndex, onSelectMove }) {
  const listRef = useRef(null);
  const selectedRef = useRef(null);

  const rows = useMemo(() => {
    const result = [];
    for (let index = 0; index < moves.length; index += 2) {
      result.push({
        number: index / 2 + 1,
        white: moves[index],
        whiteIndex: index,
        black: moves[index + 1] || null,
        blackIndex: index + 1,
      });
    }
    return result;
  }, [moves]);

  // Keep the selected move visible inside the scrollable move list only.
  useEffect(() => {
    const container = listRef.current;
    const element = selectedRef.current;
    if (!container || !element) return;

    const top = element.offsetTop;
    const bottom = top + element.offsetHeight;
    if (top < container.scrollTop) {
      container.scrollTop = Math.max(0, top - 6);
    } else if (bottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = bottom - container.clientHeight + 6;
    }
  }, [selectedIndex]);

  return (
    <section
      aria-label="Move list"
      className="rounded-lg border border-white/[0.06] bg-panel p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 className="text-[13px] font-bold text-white/90">Moves</h2>
        <span className="font-mono text-[11px] font-medium text-white/40">
          {Math.max(0, selectedIndex + 1)} / {moves.length}
        </span>
      </div>

      <div
        ref={listRef}
        className="scroll-area relative max-h-[168px] overflow-y-auto rounded-md bg-[#232220] px-2 py-1.5"
      >
        {rows.map((row) => (
          <div
            key={row.number}
            className="grid grid-cols-[1.9rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 border-b border-white/[0.05] py-0.5 last:border-b-0"
          >
            <span className="pr-1 text-right font-mono text-[11px] text-white/30">
              {row.number}.
            </span>
            <MoveButton
              move={row.white}
              index={row.whiteIndex}
              selected={selectedIndex === row.whiteIndex}
              onSelect={onSelectMove}
              buttonRef={selectedIndex === row.whiteIndex ? selectedRef : null}
            />
            {row.black ? (
              <MoveButton
                move={row.black}
                index={row.blackIndex}
                selected={selectedIndex === row.blackIndex}
                onSelect={onSelectMove}
                buttonRef={selectedIndex === row.blackIndex ? selectedRef : null}
              />
            ) : (
              <span aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
