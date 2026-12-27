import { useEffect, useState } from "react";
import { localeText } from "./games/shared";

export type HeistInfo = {
  index: number;
  title?: string;
  scenario?: string;
  stages: { game: string; label?: string }[];
  fails: number;
  maxFails: number;
  retry: boolean;
  remaining?: number;
  intro: number;
};

type Options = Record<string, unknown>;

export function readHeist(value: unknown): HeistInfo | null {
  if (!value || typeof value !== "object") return null;
  const heist = value as Partial<HeistInfo>;
  if (!Array.isArray(heist.stages) || typeof heist.index !== "number") return null;
  return {
    index: heist.index,
    title: heist.title,
    scenario: heist.scenario,
    stages: heist.stages,
    fails: Number(heist.fails) || 0,
    maxFails: Number(heist.maxFails) || 0,
    retry: heist.retry === true,
    remaining: typeof heist.remaining === "number" ? heist.remaining : undefined,
    intro: Number(heist.intro) || 0,
  };
}

const stageName = (options: Options, stage: HeistInfo["stages"][number]) =>
  stage.label ?? localeText(options, `game_${stage.game}`, stage.game);

const heistTitle = (options: Options, heist: HeistInfo) =>
  heist.title ?? localeText(options, `heistScenario_${heist.scenario}`, localeText(options, "heistTitle", "Heist"));

function formatClock(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function HeistClock({ remaining, running }: { remaining: number; running: boolean }) {
  const [left, setLeft] = useState(remaining);
  useEffect(() => {
    if (!running) return;
    const startedAt = performance.now();
    const timer = window.setInterval(() => setLeft(Math.max(0, remaining - (performance.now() - startedAt))), 200);
    return () => window.clearInterval(timer);
  }, [remaining, running]);
  return <time className={left <= 15000 ? "is-low" : undefined}>{formatClock(left)}</time>;
}

// Progress of the whole chain; stays on screen between stages.
export function HeistBar({ heist, options, running }: { heist: HeistInfo; options: Options; running: boolean }) {
  return (
    <header className="heist-bar">
      <strong>{heistTitle(options, heist)}</strong>
      <ol>
        {heist.stages.map((stage, position) => {
          const state = position + 1 < heist.index ? "is-done" : position + 1 === heist.index ? "is-current" : "";
          return (
            <li key={position} className={state} aria-current={state === "is-current" ? "step" : undefined}>
              <span>{stageName(options, stage)}</span>
            </li>
          );
        })}
      </ol>
      {heist.maxFails > 0 && (
        <span className="heist-bar__retries">
          {localeText(options, "heistRetries", "Retries left: {left}", { left: Math.max(0, heist.maxFails - heist.fails) })}
        </span>
      )}
      {heist.remaining !== undefined && <HeistClock remaining={heist.remaining} running={running} />}
    </header>
  );
}

export function StageIntro({ heist, options }: { heist: HeistInfo; options: Options }) {
  return (
    <div className={`heist-intro${heist.retry ? " is-retry" : ""}`} role="status">
      <p>
        {heist.retry
          ? localeText(options, "heistRetry", "Try again")
          : localeText(options, "heistStage", "Stage {stage} of {total}", { stage: heist.index, total: heist.stages.length })}
      </p>
      <h1>{stageName(options, heist.stages[heist.index - 1])}</h1>
      <i style={{ animationDuration: `${heist.intro}ms` }} />
    </div>
  );
}
