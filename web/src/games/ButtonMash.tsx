import { useEffect, useRef, useState } from 'react';
import { numberOption } from './logic';
import { GamePanel, localeText, type GameProps } from './shared';

const RANDOM_KEYS = ['E', 'F', 'G', 'Q', 'R'];

function readKey(value: unknown) {
  if (typeof value === 'string' && /^[a-z]$/i.test(value)) return value.toUpperCase();
  if (value === 'random') return RANDOM_KEYS[Math.floor(Math.random() * RANDOM_KEYS.length)];
  return 'E';
}

export function ButtonMash({ options, onComplete }: GameProps) {
  const gain = numberOption(options.gain, 6, 1, 25);
  const drain = numberOption(options.drain, 14, 0, 60);
  const timeLimit = numberOption(options.timeLimit, 8000, 2000, 60000, true);
  const [key] = useState(() => readKey(options.key));
  const text = (name: string, fallback: string) => localeText(options, name, fallback);

  const [fill, setFill] = useState(0);
  const [left, setLeft] = useState(timeLimit);
  const [rate, setRate] = useState(0);
  const [pressed, setPressed] = useState(false);
  const live = useRef({ fill: 0, presses: [] as number[], total: 0 });
  const finished = useRef(false);
  const started = useRef(performance.now());

  const finish = (success: boolean) => {
    if (finished.current) return;
    finished.current = true;
    onComplete(success, {
      fill: Math.round(live.current.fill),
      presses: live.current.total,
      elapsedMs: Math.round(performance.now() - started.current),
    });
  };

  const press = () => {
    if (finished.current) return;
    const state = live.current;
    state.fill = Math.min(100, state.fill + gain);
    state.total += 1;
    state.presses.push(performance.now());
    setFill(state.fill);
    setPressed(true);
    if (state.fill >= 100) finish(true);
  };

  useEffect(() => {
    let previous = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      if (finished.current) return;
      const dt = Math.min(now - previous, 50) / 1000;
      previous = now;
      const state = live.current;
      // The bar only drains once the player has started.
      if (state.total > 0) state.fill = Math.max(0, state.fill - drain * dt);
      state.presses = state.presses.filter((time) => now - time < 1000);
      const remaining = Math.max(0, timeLimit - (now - started.current));
      setFill(state.fill);
      setRate(state.presses.length);
      setLeft(remaining);
      if (remaining <= 0) return finish(false);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads live refs; one loop per session
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== `Key${key}`) return;
      event.preventDefault();
      if (!event.repeat) press();
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === `Key${key}`) setPressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  });

  const percent = Math.floor(fill);
  return (
    <GamePanel
      variant="buttonmash"
      compact={options.compact === true}
      eyebrow={text('mashEyebrow', 'CHARGE // FA-88')}
      title={text('mashTitle', 'Build the charge')}
      status={localeText(options, 'mashStatus', '{seconds}s LEFT', { seconds: (left / 1000).toFixed(1) })}
      instructions={localeText(options, 'mashInstructions', 'Tap {key} as fast as you can. The charge drains when you slow down. Holding the key does nothing.', { key })}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className="button-mash">
        <button
          type="button"
          className={`button-mash__key${pressed ? ' is-pressed' : ''}`}
          onPointerDown={(event) => {
            event.preventDefault();
            press();
          }}
          onPointerUp={() => setPressed(false)}
          onPointerLeave={() => setPressed(false)}
          aria-label={localeText(options, 'mashKey', 'Press {key}', { key })}
        >
          {key}
        </button>
        <div className="button-mash__meter">
          <div className="button-mash__value">
            <strong>{percent}%</strong>
            <span>{text('mashCharge', 'CHARGE')}</span>
          </div>
          <div className="button-mash__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <i style={{ transform: `scaleX(${fill / 100})` }} />
          </div>
          <dl>
            <dt>{text('mashRate', 'PRESSES / S')}</dt>
            <dd>{rate}</dd>
            <dt>{text('mashDrain', 'DRAIN / S')}</dt>
            <dd>{Math.round(drain)}%</dd>
          </dl>
        </div>
      </div>
    </GamePanel>
  );
}
