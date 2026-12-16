import { useEffect, useRef, useState } from 'react';
import { numberOption, pinOverset, pinRelease, SHEAR_LINE, shuffled } from './logic';
import { GamePanel, localeText, playCue, type GameProps } from './shared';

const FALL_SPEED = 150; // percent of the travel per second
// Visual mapping of the 0-100 travel onto the chamber height (percent).
const travelToChamber = (value: number) => 25 + value * 0.5;

export function PinTumbler({ options, onComplete }: GameProps) {
  const pins = numberOption(options.pins, 4, 3, 7, true);
  const tolerance = numberOption(options.tolerance, 7, 2, 20);
  const maxErrors = numberOption(options.maxErrors, 2, 0, 10, true);
  const bindingOrder = options.bindingOrder !== false;
  const text = (key: string, fallback: string) => localeText(options, key, fallback);

  // Each pin has its own spring, so the lift speed differs between pins.
  const [springs] = useState(() => Array.from({ length: pins }, () => 48 + Math.random() * 30));
  const [order] = useState(() => shuffled(Array.from({ length: pins }, (_, index) => index)));
  const [heights, setHeights] = useState(() => Array.from({ length: pins }, () => 0));
  const [set, setSet] = useState(() => Array.from({ length: pins }, () => false));
  const [selected, setSelected] = useState(0);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState('');

  const live = useRef({ heights: heights.slice(), set: set.slice(), selected: 0, next: 0, errors: 0 });
  const lifting = useRef(false);
  const blocked = useRef(false); // an overset pin must be released before lifting again
  const finished = useRef(false);
  const started = useRef(performance.now());

  const finish = (success: boolean) => {
    if (finished.current) return;
    finished.current = true;
    const state = live.current;
    onComplete(success, {
      pinsSet: state.set.filter(Boolean).length,
      errors: state.errors,
      elapsedMs: Math.round(performance.now() - started.current),
    });
  };

  const isBinding = (pin: number) => !bindingOrder || order[live.current.next] === pin;

  const addError = (message: string) => {
    const state = live.current;
    state.errors += 1;
    setErrors(state.errors);
    setFeedback(message);
    if (state.errors > maxErrors) finish(false);
    else playCue(options, 'error');
  };

  const release = () => {
    if (!lifting.current) return;
    lifting.current = false;
    blocked.current = false;
    if (finished.current) return;
    const state = live.current;
    const pin = state.selected;
    if (state.set[pin]) return;
    const outcome = pinRelease(state.heights[pin], tolerance, isBinding(pin));
    if (outcome === 'set') {
      state.set[pin] = true;
      state.heights[pin] = SHEAR_LINE;
      state.next += 1;
      setSet(state.set.slice());
      setFeedback(text('pinSet', 'PIN SET'));
      if (state.set.every(Boolean)) finish(true);
      else playCue(options, 'step');
    } else if (outcome === 'not-binding') {
      setFeedback(text('pinNotBinding', 'This pin is not binding yet. Try another one.'));
    } else {
      setFeedback('');
    }
  };

  const lift = () => {
    if (finished.current || blocked.current || live.current.set[live.current.selected]) return;
    lifting.current = true;
  };

  const select = (pin: number) => {
    if (lifting.current) return;
    const next = (pin + pins) % pins;
    live.current.selected = next;
    setSelected(next);
  };

  useEffect(() => {
    let previous = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - previous, 50) / 1000;
      previous = now;
      const state = live.current;
      if (!finished.current) {
        state.heights = state.heights.map((height, pin) => {
          if (state.set[pin]) return SHEAR_LINE;
          if (pin === state.selected && lifting.current && !blocked.current) {
            // The binding pin resists a little: that is the hint to find it.
            const speed = springs[pin] * (isBinding(pin) ? 0.72 : 1.18);
            return Math.min(100, height + speed * dt);
          }
          return Math.max(0, height - FALL_SPEED * dt);
        });
        const pin = state.selected;
        if (lifting.current && !blocked.current && !state.set[pin] && pinOverset(state.heights[pin], tolerance)) {
          blocked.current = true;
          state.heights[pin] = 0;
          addError(text('pinOverset', 'OVERSET - the pin dropped.'));
        }
        setHeights(state.heights.slice());
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads live refs; one loop per session
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') select(live.current.selected - 1);
      if (event.code === 'KeyD' || event.code === 'ArrowRight') select(live.current.selected + 1);
      if (event.code === 'KeyW' || event.code === 'ArrowUp' || event.code === 'Space') {
        event.preventDefault();
        lift();
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === 'KeyW' || event.code === 'ArrowUp' || event.code === 'Space') release();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('pointerup', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('blur', release);
    };
  });

  const setCount = set.filter(Boolean).length;
  return (
    <GamePanel
      variant="pintumbler"
      compact={options.compact === true}
      eyebrow={text('pinEyebrow', 'CYLINDER // FA-84')}
      title={text('pinTitle', 'Set the pins')}
      status={localeText(options, 'pinStatus', '{set}/{pins} SET · {errors}/{maxErrors} ERRORS', { set: setCount, pins, errors, maxErrors })}
      instructions={text('pinInstructions', 'Pick a pin with A/D, hold W to lift it and release on the shear line. The binding pin lifts slower.')}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className="pin-tumbler">
        <div className="pin-tumbler__lock" style={{ '--shear': travelToChamber(SHEAR_LINE) } as React.CSSProperties}>
          <i className="pin-tumbler__line" aria-hidden="true"><span>{text('pinShearLine', 'SHEAR LINE')}</span></i>
          {heights.map((height, pin) => (
            <button
              key={pin}
              type="button"
              className={`pin-tumbler__chamber${pin === selected ? ' is-selected' : ''}${set[pin] ? ' is-set' : ''}`}
              aria-label={localeText(options, 'pinLabel', 'Pin {pin}', { pin: pin + 1 })}
              aria-pressed={pin === selected}
              onPointerDown={(event) => {
                event.preventDefault();
                select(pin);
                live.current.selected = pin;
                lift();
              }}
            >
              <span className="pin-tumbler__pin" style={{ bottom: `${travelToChamber(height)}%` }}>
                <i className="pin-tumbler__driver" />
                <i className="pin-tumbler__key" />
              </span>
              <small>{pin + 1}</small>
            </button>
          ))}
        </div>
        <p className="instrument-note" role="status">{feedback || text('pinHint', 'Lift the selected pin to the line, then let go.')}</p>
      </div>
    </GamePanel>
  );
}
