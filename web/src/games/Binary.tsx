import { useEffect, useRef, useState } from 'react';
import { binaryTarget, bitsValue, numberOption } from './logic';
import { GamePanel, localeText, playCue, type GameProps } from './shared';

export function Binary({ options, onComplete }: GameProps) {
  const bitCount = numberOption(options.bits, 6, 3, 10, true);
  const rounds = numberOption(options.rounds, 2, 1, 6, true);
  const maxErrors = numberOption(options.maxErrors, 1, 0, 10, true);
  const showValues = options.showValues !== false;
  const showSum = options.showSum === true;
  const text = (key: string, fallback: string) => localeText(options, key, fallback);

  const [target, setTarget] = useState(() => binaryTarget(bitCount));
  const [bits, setBits] = useState(() => Array.from({ length: bitCount }, () => false));
  const [round, setRound] = useState(1);
  const [errors, setErrors] = useState(0);
  const [flash, setFlash] = useState<'error' | 'success' | null>(null);
  const finished = useRef(false);
  const flashTimer = useRef<number>();
  const started = useRef(performance.now());
  const value = bitsValue(bits);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  const showFlash = (kind: 'error' | 'success') => {
    setFlash(kind);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 450);
  };

  const toggle = (index: number) => {
    if (finished.current || index < 0 || index >= bitCount) return;
    setBits((current) => current.map((bit, bitIndex) => (bitIndex === index ? !bit : bit)));
  };

  const submit = () => {
    if (finished.current) return;
    const data = () => ({ roundsCompleted: round - 1, errors, elapsedMs: Math.round(performance.now() - started.current) });
    if (value === target) {
      if (round >= rounds) {
        finished.current = true;
        onComplete(true, { ...data(), roundsCompleted: rounds });
        return;
      }
      playCue(options, 'step');
      showFlash('success');
      setRound(round + 1);
      setTarget(binaryTarget(bitCount, Math.random, target));
      setBits(Array.from({ length: bitCount }, () => false));
      return;
    }
    const nextErrors = errors + 1;
    setErrors(nextErrors);
    showFlash('error');
    if (nextErrors > maxErrors) {
      finished.current = true;
      onComplete(false, { ...data(), errors: nextErrors });
    } else {
      playCue(options, 'error');
    }
  };

  // Keys 1-9 and 0 toggle bits from the left; Enter submits.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
        return;
      }
      if (!/^[0-9]$/.test(event.key)) return;
      const index = event.key === '0' ? 9 : Number(event.key) - 1;
      toggle(index);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GamePanel
      variant="binary"
      compact={options.compact === true}
      eyebrow={text('binaryEyebrow', 'REGISTER // FA-91')}
      title={text('binaryTitle', 'Convert to binary')}
      status={localeText(options, 'binaryStatus', 'ROUND {round}/{rounds} · {errors}/{maxErrors} ERRORS', { round, rounds, errors, maxErrors })}
      instructions={text('binaryInstructions', 'Flip the bits until they add up to the target, then confirm. Keys 1-9/0 flip bits, Enter confirms.')}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className={`binary${flash ? ` is-${flash}` : ''}`}>
        <div className="binary__readout">
          <div>
            <span>{text('binaryTarget', 'TARGET')}</span>
            <strong>{target}</strong>
          </div>
          {showSum && (
            <div className="binary__sum">
              <span>{text('binaryCurrent', 'CURRENT')}</span>
              <strong>{value}</strong>
            </div>
          )}
        </div>
        <div className="binary__bits" style={{ gridTemplateColumns: `repeat(${bitCount}, 1fr)` }}>
          {bits.map((bit, index) => (
            <button
              key={index}
              type="button"
              className={bit ? 'is-on' : ''}
              aria-pressed={bit}
              aria-label={localeText(options, 'binaryBit', 'Bit {bit}', { bit: 2 ** (bitCount - 1 - index) })}
              onClick={() => toggle(index)}
            >
              <b>{bit ? '1' : '0'}</b>
              {showValues && <small>{2 ** (bitCount - 1 - index)}</small>}
            </button>
          ))}
        </div>
        <button type="button" className="action-button" onClick={submit}>
          {text('binarySubmit', 'CONFIRM')}
        </button>
      </div>
    </GamePanel>
  );
}
