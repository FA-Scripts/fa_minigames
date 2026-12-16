import { useEffect, useRef, useState } from 'react';
import { numberOption, placeNodes, shuffled, stepNodes, type DriftNode } from './logic';
import { GamePanel, localeText, playCue, type GameProps } from './shared';

const WIDTH = 560;
const HEIGHT = 300;
const RADIUS = 28;
const BASE_SPEED = 85; // px per second at speed 1

export function Drift({ options, onComplete }: GameProps) {
  const count = numberOption(options.count, 5, 3, 9, true);
  const speed = numberOption(options.speed, 1.4, 0.3, 4);
  const previewDuration = numberOption(options.previewDuration, 3000, 1000, 10000, true);
  const maxErrors = numberOption(options.maxErrors, 0, 0, 10, true);
  const text = (key: string, fallback: string) => localeText(options, key, fallback);

  // labels[node] is the position (1-based) in which the node must be clicked.
  const [labels] = useState(() => shuffled(Array.from({ length: count }, (_, index) => index + 1)));
  const nodes = useRef<DriftNode[]>(
    placeNodes(count, WIDTH, HEIGHT, RADIUS).map((point) => {
      const angle = Math.random() * Math.PI * 2;
      const velocity = BASE_SPEED * speed * (0.8 + Math.random() * 0.4);
      return { ...point, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity };
    }),
  );
  const elements = useRef<(HTMLButtonElement | null)[]>([]);
  const [preview, setPreview] = useState(true);
  const [done, setDone] = useState<boolean[]>(() => Array.from({ length: count }, () => false));
  const [next, setNext] = useState(1);
  const [errors, setErrors] = useState(0);
  const [miss, setMiss] = useState<number | null>(null);
  const [previewLeft, setPreviewLeft] = useState(1);
  const live = useRef({ done: done.slice(), next: 1, errors: 0, preview: true });
  const finished = useRef(false);
  const missTimer = useRef<number>();
  const started = useRef(performance.now());

  useEffect(() => () => window.clearTimeout(missTimer.current), []);

  useEffect(() => {
    let previous = performance.now();
    const previewEnds = previous + previewDuration;
    let frame = 0;
    const place = () => {
      nodes.current.forEach((node, index) => {
        const element = elements.current[index];
        if (element) element.style.transform = `translate(${node.x - RADIUS}px, ${node.y - RADIUS}px)`;
      });
    };
    const tick = (now: number) => {
      const dt = Math.min(now - previous, 50) / 1000;
      previous = now;
      if (live.current.preview) {
        const left = previewEnds - now;
        setPreviewLeft(Math.max(0, left) / previewDuration);
        if (left <= 0) {
          live.current.preview = false;
          setPreview(false);
        }
      } else if (!finished.current) {
        // Found nodes stop moving so they no longer get in the way.
        stepNodes(nodes.current, dt, WIDTH, HEIGHT, RADIUS, live.current.done);
      }
      place();
      frame = requestAnimationFrame(tick);
    };
    place();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per session, state lives in refs
  }, []);

  const select = (node: number) => {
    const state = live.current;
    if (state.preview || finished.current || state.done[node]) return;
    const data = () => ({ found: state.next - 1, errors: state.errors, elapsedMs: Math.round(performance.now() - started.current) });
    if (labels[node] === state.next) {
      state.done[node] = true;
      state.next += 1;
      setDone(state.done.slice());
      setNext(state.next);
      if (state.next > count) {
        finished.current = true;
        onComplete(true, data());
      } else {
        playCue(options, 'step');
      }
      return;
    }
    state.errors += 1;
    setErrors(state.errors);
    setMiss(node);
    window.clearTimeout(missTimer.current);
    missTimer.current = window.setTimeout(() => setMiss(null), 500);
    if (state.errors > maxErrors) {
      finished.current = true;
      onComplete(false, data());
    } else {
      playCue(options, 'error');
    }
  };

  return (
    <GamePanel
      variant="drift"
      compact={options.compact === true}
      eyebrow={text('driftEyebrow', 'TRACKER // FA-95')}
      title={text('driftTitle', 'Follow the signals')}
      status={preview
        ? text('driftMemorize', 'MEMORIZE')
        : localeText(options, 'driftStatus', 'NEXT {next} · {errors}/{maxErrors} ERRORS', { next: Math.min(next, count), errors, maxErrors })}
      instructions={text('driftInstructions', 'Memorize the numbers. Once they hide and start drifting, click the nodes in order from 1.')}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className="drift">
        <div className="drift__arena" style={{ width: WIDTH, height: HEIGHT }}>
          {labels.map((label, node) => (
            <button
              key={node}
              type="button"
              ref={(element) => {
                elements.current[node] = element;
              }}
              className={`drift__node${preview || done[node] ? ' is-revealed' : ''}${done[node] ? ' is-done' : ''}${miss === node ? ' is-miss' : ''}`}
              style={{ width: RADIUS * 2, height: RADIUS * 2 }}
              onPointerDown={(event) => {
                event.preventDefault();
                select(node);
              }}
              aria-label={preview || done[node]
                ? localeText(options, 'driftNodeNumber', 'Node {number}', { number: label })
                : text('driftNode', 'Hidden node')}
            >
              <span>{preview || done[node] ? label : ''}</span>
            </button>
          ))}
        </div>
        <div className="drift__timer" aria-hidden="true">
          <i style={{ transform: `scaleX(${preview ? previewLeft : 0})` }} />
        </div>
      </div>
    </GamePanel>
  );
}
