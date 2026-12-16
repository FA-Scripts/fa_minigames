import { useEffect, useMemo, useRef, useState } from "react";
import { clampOption, GamePanel, localeText, shuffle, type GameProps } from "./shared";

export function Pattern({ options, onComplete }: GameProps) {
  const length = clampOption(options, "length", 6, 3, 9);
  const previewDuration = clampOption(
    options,
    "previewDuration",
    1800,
    800,
    5000,
  );
  const pattern = useMemo(
    () => shuffle(Array.from({ length: 16 }, (_, i) => i)).slice(0, length),
    [length],
  );
  const [preview, setPreview] = useState(true);
  const [selected, setSelected] = useState<number[]>([]);
  const [cursor, setCursor] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(false), previewDuration);
    return () => window.clearTimeout(timer);
  }, [previewDuration]);
  // Buttons are disabled during the preview, so focus only once they are live.
  useEffect(() => {
    if (!preview) buttons.current[0]?.focus();
  }, [preview]);
  const choose = (cell: number) => {
    if (preview || selected.includes(cell) || selected.length >= length) return;
    const next = [...selected, cell];
    setSelected(next);
    if (next.length === length)
      onComplete(
        pattern.every((value) => next.includes(value)),
        { selected: next },
      );
  };
  return (
    <GamePanel
      variant="pattern"
      compact={options.compact === true}
      eyebrow={localeText(options, "patternEyebrow", "ACCESS MATRIX")}
      title={localeText(options, "patternTitle", "Restore the pattern")}
      status={preview ? localeText(options, "patternMemorize", "MEMORIZE") : localeText(options, "patternStatus", "{selected}/{length} SELECTED", { selected: selected.length, length })}
      instructions={localeText(options, "patternInstructions", "Remember every active cell, then select the same set.")}
      cancelLabel={localeText(options, "cancel", "CANCEL")}
    >
      <div
        className="pattern-grid"
        onKeyDown={(event) => {
          const offsets: Record<string, number> = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 };
          const offset = offsets[event.key];
          if (offset === undefined) return;
          event.preventDefault();
          const next = cursor + offset;
          const sameRow = Math.floor(next / 4) === Math.floor(cursor / 4);
          if (next < 0 || next > 15 || (Math.abs(offset) === 1 && !sameRow)) return;
          setCursor(next);
          buttons.current[next]?.focus();
        }}
      >
        {Array.from({ length: 16 }, (_, cell) => (
          <button
            key={cell}
            ref={(element) => {
              buttons.current[cell] = element;
            }}
            tabIndex={cell === cursor ? 0 : -1}
            onFocus={() => setCursor(cell)}
            className={
              (preview ? pattern : selected).includes(cell) ? "is-active" : ""
            }
            onClick={() => choose(cell)}
            disabled={preview}
            aria-label={localeText(options, "patternCell", "Cell {cell}", { cell: cell + 1 })}
          />
        ))}
      </div>
    </GamePanel>
  );
}
