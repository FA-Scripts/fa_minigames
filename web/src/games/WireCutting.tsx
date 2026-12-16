import { useEffect, useRef, useState } from 'react';
import { createWireLayout, numberOption } from './logic';
import { GamePanel, localeText, playCue, type GameProps } from './shared';

const WIDTH = 560;
const HEIGHT = 250;
const TOP = 34;
const BOTTOM = 216;

const columnX = (index: number, count: number) => 40 + (index * (WIDTH - 80)) / (count - 1);

function wirePath(from: number, to: number, bends: [number, number]) {
  const x1 = from;
  const x2 = to;
  return `M ${x1} ${BOTTOM} C ${bends[0] * WIDTH} ${BOTTOM - 70}, ${bends[1] * WIDTH} ${TOP + 70}, ${x2} ${TOP}`;
}

export function WireCutting({ options, onComplete }: GameProps) {
  const wires = numberOption(options.wires, 6, 4, 8, true);
  const cuts = Math.min(numberOption(options.cuts, 2, 1, 4, true), wires);
  const maxErrors = numberOption(options.maxErrors, 0, 0, 5, true);
  const text = (key: string, fallback: string) => localeText(options, key, fallback);

  const [layout] = useState(() => createWireLayout(wires, cuts));
  const [cut, setCut] = useState<boolean[]>(() => Array.from({ length: wires }, () => false));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const finished = useRef(false);
  const wrongTimer = useRef<number>();
  const started = useRef(performance.now());

  useEffect(() => () => window.clearTimeout(wrongTimer.current), []);

  // Terminal numbers shown at the bottom (1-based) and cut clips at the top.
  const target = layout.targets[step];

  const cutWire = (wire: number) => {
    if (finished.current || cut[wire]) return;
    const nextCut = cut.map((value, index) => value || index === wire);
    setCut(nextCut);
    const data = (done: number, nextErrors: number) => ({ cuts: done, errors: nextErrors, elapsedMs: Math.round(performance.now() - started.current) });
    if (wire === target) {
      const next = step + 1;
      setStep(next);
      if (next >= layout.targets.length) {
        finished.current = true;
        onComplete(true, data(next, errors));
      } else {
        playCue(options, 'step');
      }
      return;
    }
    const nextErrors = errors + 1;
    setErrors(nextErrors);
    setWrong(wire);
    window.clearTimeout(wrongTimer.current);
    wrongTimer.current = window.setTimeout(() => setWrong(null), 600);
    if (nextErrors > maxErrors) {
      finished.current = true;
      onComplete(false, data(step, nextErrors));
    } else {
      playCue(options, 'error');
    }
  };

  // Top clips are listed left to right; clip `slot` belongs to the wire whose top is `slot`.
  const wireAtTop = Array.from({ length: wires }, (_, slot) => layout.top.indexOf(slot));

  return (
    <GamePanel
      variant="wirecutting"
      compact={options.compact === true}
      eyebrow={text('cutEyebrow', 'CHARGE HARNESS // FA-97')}
      title={text('cutTitle', 'Defuse the harness')}
      status={localeText(options, 'cutStatus', 'CUT {step}/{cuts} · {errors}/{maxErrors} ERRORS', { step, cuts: layout.targets.length, errors, maxErrors })}
      instructions={text('cutInstructions', 'Follow the wire from the given terminal to its clip at the top and cut it there. Colours repeat, so trace carefully.')}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className="wire-cutting">
        <div className="wire-cutting__order">
          {layout.targets.map((wire, index) => (
            <span key={index} className={index < step ? 'is-done' : index === step ? 'is-current' : ''}>
              <small>{index + 1}.</small> {localeText(options, 'cutTerminal', 'TERMINAL {terminal}', { terminal: wire + 1 })}
            </span>
          ))}
        </div>
        <svg className="wire-cutting__board" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={text('cutTitle', 'Defuse the harness')}>
          <rect className="wire-cutting__rail" x="20" y={TOP - 14} width={WIDTH - 40} height="10" rx="5" />
          <rect className="wire-cutting__rail" x="20" y={BOTTOM + 4} width={WIDTH - 40} height="10" rx="5" />
          {layout.colors.map((color, wire) => (
            <path
              key={wire}
              className={`wire-cutting__wire is-${color}${cut[wire] ? ' is-cut' : ''}${wrong === wire ? ' is-wrong' : ''}`}
              d={wirePath(columnX(wire, wires), columnX(layout.top[wire], wires), layout.bends[wire])}
              pathLength={100}
            />
          ))}
          {layout.colors.map((_, wire) => (
            <g key={wire} className="wire-cutting__terminal" transform={`translate(${columnX(wire, wires)} ${BOTTOM})`}>
              <circle r="9" />
              <text y="31">{wire + 1}</text>
            </g>
          ))}
          {wireAtTop.map((wire, slot) => (
            <g
              key={slot}
              role="button"
              tabIndex={0}
              aria-label={localeText(options, 'cutClip', 'Clip {clip}', { clip: String.fromCharCode(65 + slot) })}
              className={`wire-cutting__clip${cut[wire] ? ' is-cut' : ''}${wrong === wire ? ' is-wrong' : ''}`}
              transform={`translate(${columnX(slot, wires)} ${TOP})`}
              onClick={() => cutWire(wire)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  cutWire(wire);
                }
              }}
            >
              <rect x="-16" y="-14" width="32" height="28" rx="6" />
              <text y="-22">{String.fromCharCode(65 + slot)}</text>
              <path d="M -6 -5 L 6 5 M 6 -5 L -6 5" />
            </g>
          ))}
        </svg>
        <p className="instrument-note" role="status">
          {target === undefined
            ? text('cutDone', 'HARNESS SAFE')
            : localeText(options, 'cutNext', 'Cut the wire from terminal {terminal}.', { terminal: target + 1 })}
        </p>
      </div>
    </GamePanel>
  );
}
