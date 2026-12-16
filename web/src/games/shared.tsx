import type { CSSProperties, ReactNode } from "react";

export type GameProps = {
  options: Record<string, unknown>;
  onComplete: (success: boolean, data?: Record<string, unknown>) => void;
};

export function clampOption(
  options: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number,
) {
  const value = Number(options[key]);
  return Math.min(
    max,
    Math.max(min, Number.isFinite(value) ? value : fallback),
  );
}

export function localeText(
  options: Record<string, unknown>,
  key: string,
  fallback: string,
  variables: Record<string, string | number> = {},
) {
  const locale =
    options.locale && typeof options.locale === "object"
      ? (options.locale as Record<string, unknown>)
      : {};
  const value = typeof locale[key] === "string" ? locale[key] : fallback;

  return value.replace(/\{(\w+)\}/g, (token, name: string) =>
    variables[name] === undefined ? token : String(variables[name]),
  );
}

export function GamePanel({
  eyebrow,
  title,
  instructions,
  children,
  status,
  compact = false,
  variant,
  cancelLabel = "CANCEL",
}: {
  eyebrow: string;
  title: string;
  instructions: string;
  children: ReactNode;
  status?: string;
  compact?: boolean;
  variant?: string;
  cancelLabel?: string;
}) {
  const className = [
    "mini-panel",
    variant && `mini-panel--${variant}`,
    compact && "is-compact",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <section className={className}>
      <i className="panel-screw panel-screw--tl" />
      <i className="panel-screw panel-screw--tr" />
      <i className="panel-screw panel-screw--bl" />
      <i className="panel-screw panel-screw--br" />
      <header className="mini-panel__header">
        <div>
          <span>{eyebrow}</span>
          <h1>{title}</h1>
        </div>
        {status && <output aria-live="polite">{status}</output>}
      </header>
      <div className="mini-panel__stage">{children}</div>
      <footer>
        <p>{instructions}</p>
        <span>
          <kbd>ESC</kbd> {cancelLabel}
        </span>
      </footer>
    </section>
  );
}

export type Cue = "success" | "fail" | "error" | "step";

const cueTones: Record<Cue, { frequencies: number[]; type: OscillatorType; gap: number; length: number }> = {
  success: { frequencies: [520, 760], type: "square", gap: 0.13, length: 0.1 },
  fail: { frequencies: [220, 150], type: "sawtooth", gap: 0.16, length: 0.14 },
  error: { frequencies: [220, 170], type: "square", gap: 0.13, length: 0.1 },
  step: { frequencies: [640], type: "triangle", gap: 0, length: 0.06 },
};

let audioContext: AudioContext | null = null;

function readSounds(options: Record<string, unknown>) {
  const sounds =
    options.sounds && typeof options.sounds === "object"
      ? (options.sounds as Record<string, unknown>)
      : {};
  const volume = Number(sounds.volume);
  return {
    enabled: sounds.enabled !== false,
    volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.6,
  };
}

// Short synthesized cues; silently skipped when Web Audio is unavailable.
export function playCue(options: Record<string, unknown>, cue: Cue) {
  const { enabled, volume } = readSounds(options);
  if (!enabled || volume <= 0) return;
  try {
    audioContext ??= new AudioContext();
    const context = audioContext;
    if (context.state === "suspended") void context.resume();
    const tone = cueTones[cue];
    const now = context.currentTime;
    const end = now + tone.gap * (tone.frequencies.length - 1) + tone.length + 0.2;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.125 * volume), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    gain.connect(context.destination);
    tone.frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const startsAt = now + index * tone.gap;
      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(frequency, startsAt);
      oscillator.connect(gain);
      oscillator.start(startsAt);
      oscillator.stop(startsAt + tone.length);
    });
    window.setTimeout(() => gain.disconnect(), (end - now) * 1000 + 50);
  } catch {
    // Audio feedback is optional when the embedded browser blocks Web Audio.
  }
}

export function rangeStyle(value: number) {
  return { "--value": value } as CSSProperties;
}

export { shuffled as shuffle } from './logic';
