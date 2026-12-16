import { useEffect, useRef, useState } from 'react';
import { numberOption } from './logic';
import { GamePanel, localeText, playCue, type GameProps } from './shared';

const KEY_POOL = ['W', 'A', 'S', 'D', 'Q', 'E', 'R', 'F'];
const READY_DELAY = 900;

export function KeySequence({ options, onComplete }: GameProps) {
  const length = numberOption(options.length, 8, 3, 16, true);
  const keyCount = numberOption(options.keys, 6, 4, 8, true);
  const timePerKey = numberOption(options.timePerKey, 1000, 300, 5000, true);
  const maxErrors = numberOption(options.maxErrors, 0, 0, 10, true);
  const text = (key: string, fallback: string) => localeText(options, key, fallback);

  const [sequence] = useState(() => {
    const pool = KEY_POOL.slice(0, keyCount);
    // No key twice in a row, so every press is a fresh decision.
    const keys: string[] = [];
    while (keys.length < length) {
      const key = pool[Math.floor(Math.random() * pool.length)];
      if (key !== keys[keys.length - 1]) keys.push(key);
    }
    return keys;
  });
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState(0);
  const [ready, setReady] = useState(false);
  const [remaining, setRemaining] = useState(1);
  const [wrong, setWrong] = useState<string | null>(null);
  const live = useRef({ index: 0, errors: 0, deadline: 0 });
  const finished = useRef(false);
  const started = useRef(performance.now());

  const finish = (success: boolean) => {
    if (finished.current) return;
    finished.current = true;
    onComplete(success, {
      completed: live.current.index,
      errors: live.current.errors,
      elapsedMs: Math.round(performance.now() - started.current),
    });
  };

  const miss = (key: string | null) => {
    const state = live.current;
    state.errors += 1;
    setErrors(state.errors);
    setWrong(key ?? 'timeout');
    if (state.errors > maxErrors) return finish(false);
    playCue(options, 'error');
    state.deadline = performance.now() + timePerKey;
  };

  const press = (key: string) => {
    if (!ready || finished.current) return;
    const state = live.current;
    if (key !== sequence[state.index]) return miss(key);
    state.index += 1;
    setIndex(state.index);
    setWrong(null);
    if (state.index >= sequence.length) return finish(true);
    playCue(options, 'step');
    state.deadline = performance.now() + timePerKey;
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      live.current.deadline = performance.now() + timePerKey;
      setReady(true);
    }, READY_DELAY);
    return () => window.clearTimeout(timer);
  }, [timePerKey]);

  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    const tick = (now: number) => {
      if (finished.current) return;
      const left = live.current.deadline - now;
      if (left <= 0) miss(null);
      setRemaining(Math.max(0, live.current.deadline - performance.now()) / timePerKey);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || !/^Key[A-Z]$/.test(event.code)) return;
      event.preventDefault();
      press(event.code.slice(3));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GamePanel
      variant="keysequence"
      compact={options.compact === true}
      eyebrow={text('keysEyebrow', 'INPUT BUFFER // FA-86')}
      title={text('keysTitle', 'Key sequence')}
      status={localeText(options, 'keysStatus', '{done}/{length} · {errors}/{maxErrors} ERRORS', { done: index, length, errors, maxErrors })}
      instructions={text('keysInstructions', 'Press the highlighted key before its timer runs out. A wrong key counts as an error.')}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className={`key-sequence${ready ? '' : ' is-waiting'}`}>
        <div className="key-sequence__keys">
          {sequence.map((key, keyIndex) => (
            <kbd
              key={keyIndex}
              className={keyIndex < index ? 'is-done' : keyIndex === index ? `is-current${wrong ? ' is-wrong' : ''}` : ''}
            >
              {key}
            </kbd>
          ))}
        </div>
        <div className="key-sequence__timer" aria-hidden="true">
          <i style={{ transform: `scaleX(${ready ? remaining : 1})` }} />
        </div>
        <p className="instrument-note" role="status">
          {ready
            ? wrong
              ? wrong === 'timeout'
                ? text('keysTimeout', 'TOO SLOW')
                : localeText(options, 'keysWrong', 'WRONG KEY: {key}', { key: wrong })
              : localeText(options, 'keysPress', 'PRESS {key}', { key: sequence[index] ?? '' })
            : text('keysReady', 'GET READY...')}
        </p>
      </div>
    </GamePanel>
  );
}
