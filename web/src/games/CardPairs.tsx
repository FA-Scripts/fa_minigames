import { useEffect, useRef, useState } from 'react';
import { createDeck, deckColumns, numberOption } from './logic';
import { GamePanel, localeText, playCue, type GameProps } from './shared';

const HIDE_DELAY = 850;

// Simple 24x24 stroke icons, one per pair.
const ICONS: JSX.Element[] = [
  <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" /></>,
  <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z" />,
  <><circle cx="8" cy="12" r="4" /><path d="M12 12h9M18 12v3M21 12v3" /></>,
  <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  <path d="M12 3 21 12 12 21 3 12z" />,
  <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  <path d="M12 4 21 20H3z" />,
];

export function CardPairs({ options, onComplete }: GameProps) {
  const pairs = numberOption(options.pairs, 6, 3, 10, true);
  const maxMistakes = numberOption(options.maxMistakes, 6, 0, 50, true);
  const previewDuration = numberOption(options.previewDuration, 1000, 0, 10000, true);
  const text = (key: string, fallback: string) => localeText(options, key, fallback);

  const [deck] = useState(() => createDeck(pairs));
  const columns = deckColumns(deck.length);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<boolean[]>(() => deck.map(() => false));
  const [mistakes, setMistakes] = useState(0);
  const [preview, setPreview] = useState(previewDuration > 0);
  const [cursor, setCursor] = useState(0);
  const [feedback, setFeedback] = useState<'match' | 'miss' | null>(null);
  const locked = useRef(false);
  const finished = useRef(false);
  const hideTimer = useRef<number>();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const started = useRef(performance.now());

  useEffect(() => {
    if (!preview) return;
    const timer = window.setTimeout(() => setPreview(false), previewDuration);
    return () => window.clearTimeout(timer);
  }, [preview, previewDuration]);
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  const flip = (card: number) => {
    if (preview || locked.current || finished.current || matched[card] || open.includes(card)) return;
    const next = [...open, card];
    setOpen(next);
    if (next.length < 2) {
      // A new pair starts: drop the previous pair's feedback.
      setFeedback(null);
      return;
    }

    const [first, second] = next;
    if (deck[first] === deck[second]) {
      const nextMatched = matched.map((value, index) => value || index === first || index === second);
      setMatched(nextMatched);
      setOpen([]);
      setFeedback('match');
      if (nextMatched.every(Boolean)) {
        finished.current = true;
        onComplete(true, { mistakes, elapsedMs: Math.round(performance.now() - started.current) });
      } else {
        playCue(options, 'step');
      }
      return;
    }

    const nextMistakes = mistakes + 1;
    setMistakes(nextMistakes);
    setFeedback('miss');
    locked.current = true;
    if (nextMistakes > maxMistakes) {
      finished.current = true;
      onComplete(false, {
        mistakes: nextMistakes,
        pairsFound: matched.filter(Boolean).length / 2,
        elapsedMs: Math.round(performance.now() - started.current),
      });
      return;
    }
    playCue(options, 'error');
    hideTimer.current = window.setTimeout(() => {
      locked.current = false;
      setOpen([]);
      setFeedback(null);
    }, HIDE_DELAY);
  };

  const found = matched.filter(Boolean).length / 2;
  return (
    <GamePanel
      variant="cardpairs"
      compact={options.compact === true}
      eyebrow={text('cardsEyebrow', 'MEMORY BANK // FA-93')}
      title={text('cardsTitle', 'Match the pairs')}
      status={localeText(options, 'cardsStatus', '{found}/{pairs} PAIRS · {mistakes}/{maxMistakes} MISSES', { found, pairs, mistakes, maxMistakes })}
      instructions={text('cardsInstructions', 'Flip two cards at a time and find every matching pair. Arrow keys and Enter also work.')}
      cancelLabel={text('cancel', 'CANCEL')}
    >
      <div className="card-pairs">
        <div
          className="card-pairs__grid"
          style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
          onKeyDown={(event) => {
            const offsets: Record<string, number> = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 };
            const offset = offsets[event.key];
            if (offset === undefined) return;
            event.preventDefault();
            const next = cursor + offset;
            const sameRow = Math.floor(next / columns) === Math.floor(cursor / columns);
            if (next < 0 || next >= deck.length || (Math.abs(offset) === 1 && !sameRow)) return;
            setCursor(next);
            buttons.current[next]?.focus();
          }}
        >
          {deck.map((icon, card) => {
            const faceUp = preview || matched[card] || open.includes(card);
            return (
              <button
                key={card}
                type="button"
                ref={(element) => {
                  buttons.current[card] = element;
                }}
                tabIndex={card === cursor ? 0 : -1}
                onFocus={() => setCursor(card)}
                className={`card-pairs__card${faceUp ? ' is-up' : ''}${matched[card] ? ' is-matched' : ''}${feedback === 'miss' && open.includes(card) ? ' is-miss' : ''}`}
                aria-label={faceUp
                  ? localeText(options, 'cardsCardIcon', 'Card {card}, symbol {icon}', { card: card + 1, icon: icon + 1 })
                  : localeText(options, 'cardsCard', 'Card {card}', { card: card + 1 })}
                onClick={() => flip(card)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">{faceUp ? ICONS[icon % ICONS.length] : null}</svg>
              </button>
            );
          })}
        </div>
        <p className="instrument-note" role="status">
          {preview
            ? text('cardsPreview', 'MEMORIZE THE CARDS')
            : feedback === 'miss' ? text('cardsMiss', 'NOT A PAIR') : feedback === 'match' ? text('cardsMatch', 'PAIR FOUND') : text('cardsHint', 'Flip two cards.')}
        </p>
      </div>
    </GamePanel>
  );
}
