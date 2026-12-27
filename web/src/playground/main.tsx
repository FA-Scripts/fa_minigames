import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import previewData from "../preview-data.json";
import {
  ColorPicker,
  CopyButton,
  Icon,
  Segments,
  Select,
  Slider,
  Switch,
} from "./controls";
import { LuaCode } from "./highlight";
import { gameLua, heistLua, type Look, type Preset } from "./lua";
import "@fontsource-variable/geist/wght.css";
import "./playground.css";

type Values = Record<string, unknown>;
type Outcome = { success: boolean; reason: string };
type Mode = "game" | "heist";

const presets = previewData.presets as Record<string, Record<Preset, Values>>;
const limits = previewData.optionLimits as unknown as Record<
  string,
  Record<string, [number, number, boolean?]>
>;
const scenarios = previewData.scenarios as Record<
  string,
  {
    stages: string[];
    presets: Record<Preset, { timeLimit: number; maxFails: number }>;
  }
>;
const locales = previewData.locales as Record<string, Record<string, string>>;
const games = Object.keys(locales.en)
  .filter((key) => key.startsWith("game_"))
  .map((key) => key.slice(5));
const levels: Preset[] = ["easy", "medium", "hard"];
const defaults = {
  style: previewData.style,
  accent: previewData.theme.accent,
  main: previewData.theme.main,
  locale: "en",
};
const maxStages = 10;
// `index.html` is the game page in development, `game.html` once deployed.
const gamePage = import.meta.env.DEV ? "index.html" : "game.html";

const gameLabel = (game: string) => locales.en[`game_${game}`];
const optionLabel = (key: string) =>
  key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .replace(/ ([A-Z])/g, (part) => part.toLowerCase());

function readUrl() {
  const params = new URLSearchParams(window.location.search);
  const pick = <T extends string>(
    key: string,
    allowed: readonly T[],
    fallback: T,
  ) => allowed.find((value) => value === params.get(key)) ?? fallback;
  const color = (key: string, fallback: string) =>
    /^[0-9a-f]{6}$/i.test(params.get(key) ?? "")
      ? `#${params.get(key)!.toUpperCase()}`
      : fallback;
  const number = (key: string, min: number, max: number) => {
    const value = params.has(key) ? Number(params.get(key)) : NaN;
    return Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : undefined;
  };
  const game = pick("game", games, "lockpick");
  const overrides: Record<string, number> = {};
  for (const [key, [min, max]] of Object.entries(limits[game] ?? {})) {
    const value = number(key, min, max);
    if (value !== undefined) overrides[key] = value;
  }
  const custom = (params.get("stages") ?? "")
    .split(",")
    .filter((name) => games.includes(name))
    .slice(0, maxStages);
  return {
    mode: pick<Mode>("mode", ["game", "heist"], "game"),
    game,
    overrides,
    preset: pick("difficulty", levels, "medium"),
    scenario: custom.length
      ? null
      : pick("scenario", Object.keys(scenarios), "bank"),
    stages: custom,
    timeLimit: number("timeLimit", 10000, 600000),
    maxFails: number("maxFails", 0, 10),
    look: {
      style: pick("style", previewData.styles, defaults.style),
      locale: pick("locale", Object.keys(locales), defaults.locale),
      accent: color("accent", defaults.accent),
      main: color("main", defaults.main),
      compact: params.get("compact") === "1",
    } satisfies Look,
  };
}

// Sends the game page the messages client/main.lua would send in-game.
function useGameFrame() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const counter = useRef(0);
  const waiting = useRef<{
    id: string;
    resolve: (outcome: Outcome) => void;
  } | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || !event.data) return;
      if (event.data.type === "fa-minigames:ready") setReady(true);
      if (event.data.type !== "fa-minigames:result") return;
      const { result } = event.data;
      const current = waiting.current;
      if (!current || result?.requestId !== current.id) return;
      const isCode =
        result.game === "keypad" && typeof result.code === "string";
      // A wrong code keeps the keypad open; a right one plays its feedback first.
      if (isCode && !result.success) return;
      waiting.current = null;
      window.setTimeout(
        () =>
          current.resolve({
            success: result.success === true,
            reason: String(result.reason),
          }),
        isCode ? 850 : 0,
      );
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const post = useCallback(
    (message: Values) =>
      frame.current?.contentWindow?.postMessage(message, "*"),
    [],
  );

  const stop = useCallback(() => {
    const current = waiting.current;
    waiting.current = null;
    if (current) {
      post({ action: "close", requestId: current.id });
      current.resolve({ success: false, reason: "replaced" });
    }
    post({ action: "heistEnd" });
  }, [post]);

  const play = useCallback(
    (game: string, options: Values, heist?: Values) =>
      new Promise<Outcome>((resolve) => {
        const id = `playground-${++counter.current}`;
        waiting.current = { id, resolve };
        post({ action: "open", game, requestId: id, options, heist });
        frame.current?.contentWindow?.focus();
      }),
    [post],
  );

  return { frame, ready, play, stop, post };
}

// The games are laid out for a desktop; narrow screens show them scaled down.
const minimumWidth = 720;
function useFit(frame: React.RefObject<HTMLIFrameElement>) {
  useEffect(() => {
    const node = frame.current;
    const stage = node?.parentElement;
    if (!node || !stage) return;
    const observer = new ResizeObserver(() => {
      const scale = Math.min(1, stage.clientWidth / minimumWidth);
      node.style.width = `${100 / scale}%`;
      node.style.height = `${100 / scale}%`;
      node.style.transform = scale < 1 ? `scale(${scale})` : "";
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [frame]);
}

const reasons: Record<string, string> = {
  completed: "Completed",
  failed: "Failed",
  timeout: "Out of time",
  cancelled: "Cancelled",
};

type Stage = { id: number; game: string };
let stageId = 0;
const newStage = (game: string): Stage => ({ id: ++stageId, game });

// Fades new stages in and slides the others to their new places. 
// Done here rather than in CSS, where moving an element in the page restarts its animation.
function useSlidingStages(chain: Stage[]) {
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<number, number>());
  useLayoutEffect(() => {
    const items = Array.from(list.current?.children ?? []) as HTMLElement[];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map(
      items.map((item, index) => [chain[index].id, item.offsetTop]),
    );
    items.forEach((item, index) => {
      const before = tops.current.get(chain[index].id);
      if (calm || before === item.offsetTop) return;
      const from =
        before === undefined
          ? { opacity: 0, transform: "translateY(12px)" }
          : {
              opacity: 1,
              transform: `translateY(${before - item.offsetTop}px)`,
            };
      item.animate([from, { opacity: 1, transform: "none" }], {
        duration: 280,
        easing: "cubic-bezier(.2, .8, .2, 1)",
        fill: "backwards",
        delay:
          before === undefined && tops.current.size !== items.length - 1
            ? index * 40
            : 0,
      });
    });
    tops.current = next;
  });
  return list;
}

const store = "https://fascripts.com";
// Lets the store's analytics tell which playground link brought a visitor.
const storeLink = (path: string, placement: string) =>
  `${store}${path}?utm_source=playground&utm_medium=referral&utm_campaign=fa_minigames&utm_content=${placement}`;
const capitalize = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);
const accents = [
  "#8D4FE8",
  "#3D7BFF",
  "#00B8D9",
  "#17B26A",
  "#F5A524",
  "#F2542D",
  "#E5484D",
  "#E94B9C",
];
const panels = [
  "#0B0B0F",
  "#101820",
  "#0E1A16",
  "#1A1214",
  "#1B1726",
  "#1C1C1E",
  "#23262D",
  "#2B2118",
];
const products = [
  {
    path: "shop-robbery",
    image: "shop-robbery/cover.webp",
    name: "Advanced Shop Robbery",
    text: "Store heists with clerks, registers and safes. Uses the drill and keypad from this collection.",
  },
  {
    path: "fa-hud",
    image: "fa-hud/cover2.webp",
    name: "FA HUD",
    text: "Modular HUD with an in-game layout editor, themes and shareable layouts.",
  },
  {
    path: "fa-pausemenu",
    image: "fa-pausemenu/cover.webp",
    name: "FA Pause Menu",
    text: "Character info, map with blip search, GTA settings, rules and tickets.",
  },
];

const initial = readUrl();

function Playground() {
  const { frame, ready, play, stop, post } = useGameFrame();
  useFit(frame);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [game, setGame] = useState(initial.game);
  const [preset, setPreset] = useState<Preset>(initial.preset);
  const [overrides, setOverrides] = useState<Record<string, number>>(
    initial.overrides,
  );
  const [scenario, setScenario] = useState<string | null>(initial.scenario);
  const [chain, setChain] = useState<Stage[]>(() =>
    (initial.scenario
      ? scenarios[initial.scenario].stages
      : initial.stages
    ).map(newStage),
  );
  const stages = useMemo(() => chain.map((stage) => stage.game), [chain]);
  const chainList = useSlidingStages(chain);
  const [timeOverride, setTimeOverride] = useState(initial.timeLimit);
  const [failsOverride, setFailsOverride] = useState(initial.maxFails);
  const [look, setLook] = useState<Look>(initial.look);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const run = useRef(0);

  const scenarioDefaults = scenario
    ? scenarios[scenario].presets[preset]
    : null;
  const timeLimit = timeOverride ?? scenarioDefaults?.timeLimit ?? 120000;
  const maxFails = failsOverride ?? scenarioDefaults?.maxFails ?? 1;

  const optionsFor = (name: string, level: Preset, extra: Values = {}) => ({
    ...presets[name][level],
    ...extra,
    style: look.style,
    compact: look.compact,
    theme: { main: look.main, accent: look.accent },
    locale: locales[look.locale],
    localeName: look.locale,
    sounds: previewData.sounds,
    scale: 1,
  });

  const begin = () => {
    stop();
    setRunning(true);
    setMessage("");
    return ++run.current;
  };
  const end = (id: number, text: string) => {
    if (id !== run.current) return;
    post({ action: "heistEnd" });
    setRunning(false);
    setMessage(text);
  };

  const startGame = async () => {
    const id = begin();
    const options: Values = optionsFor(game, preset, overrides);
    // Same rule as the client: ButtonMash outlives its own time limit.
    if (game === "buttonmash" && overrides.timeLimit !== undefined)
      options.timeout = overrides.timeLimit + 4000;
    const outcome = await play(game, options);
    end(id, `${gameLabel(game)}: ${reasons[outcome.reason] ?? outcome.reason}`);
  };

  // Mirrors the stage loop of exports.fa_minigames:Heist in client/main.lua.
  const startHeist = async () => {
    const id = begin();
    let remaining = timeLimit;
    let fails = 0;
    let retry = false;
    for (let index = 0; index < stages.length; ) {
      const options: Values = optionsFor(stages[index], preset);
      const clockEndsStage = remaining <= Number(options.timeout);
      if (clockEndsStage) options.timeout = remaining;
      const intro = previewData.heistIntro;
      const startedAt = performance.now() + intro;
      const outcome = await play(stages[index], options, {
        index: index + 1,
        scenario: scenario ?? undefined,
        stages: stages.map((name) => ({ game: name })),
        fails,
        maxFails,
        retry,
        remaining,
        intro,
      });
      if (id !== run.current) return;
      remaining = Math.max(
        0,
        remaining - Math.max(0, performance.now() - startedAt),
      );
      const stoppedAt = `at stage ${index + 1} of ${stages.length}`;
      if (outcome.success) {
        index += 1;
        retry = false;
      } else if (outcome.reason === "cancelled") {
        return end(id, `Heist cancelled ${stoppedAt}`);
      } else if (outcome.reason === "timeout" && clockEndsStage) {
        return end(id, `Out of time ${stoppedAt}`);
      } else {
        fails += 1;
        retry = true;
        if (fails > maxFails) return end(id, `Heist failed ${stoppedAt}`);
      }
      if (remaining <= 0 && index < stages.length)
        return end(id, `Out of time ${stoppedAt}`);
    }
    end(id, `Heist completed with ${Math.ceil(remaining / 1000)} s left`);
  };

  // Changing a setting stops the current run, so the code and the game match.
  const halt = () => {
    run.current += 1;
    stop();
    setRunning(false);
    setMessage("");
  };
  const change =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      halt();
      setter(value);
    };
  const changeLook = (part: Partial<Look>) => {
    halt();
    setLook((current) => ({ ...current, ...part }));
  };
  const chooseGame = (name: string) => {
    halt();
    setGame(name);
    setOverrides({});
  };
  const editStages = (next: Stage[]) => {
    halt();
    // A customised chain keeps the numbers it was showing.
    if (scenario) {
      setTimeOverride(timeLimit);
      setFailsOverride(maxFails);
    }
    setScenario(null);
    setChain(next);
  };

  const code = useMemo(
    () =>
      mode === "game"
        ? gameLua(game, preset, overrides, look, defaults)
        : heistLua(
            { scenario, stages, preset, timeLimit, maxFails },
            scenarioDefaults,
            look,
            defaults,
          ),
    [
      mode,
      game,
      preset,
      overrides,
      look,
      scenario,
      stages,
      timeLimit,
      maxFails,
      scenarioDefaults,
    ],
  );

  const query = useMemo(() => {
    const params = new URLSearchParams({ mode, difficulty: preset });
    if (mode === "game") {
      params.set("game", game);
      for (const [key, value] of Object.entries(overrides))
        params.set(key, String(value));
    } else {
      if (scenario) params.set("scenario", scenario);
      else params.set("stages", stages.join(","));
      if (timeOverride !== undefined)
        params.set("timeLimit", String(timeOverride));
      if (failsOverride !== undefined)
        params.set("maxFails", String(failsOverride));
    }
    if (look.style !== defaults.style) params.set("style", look.style);
    if (look.locale !== defaults.locale) params.set("locale", look.locale);
    if (look.accent !== defaults.accent)
      params.set("accent", look.accent.slice(1));
    if (look.main !== defaults.main) params.set("main", look.main.slice(1));
    if (look.compact) params.set("compact", "1");
    return params.toString();
  }, [
    mode,
    game,
    preset,
    overrides,
    scenario,
    stages,
    timeOverride,
    failsOverride,
    look,
  ]);

  useEffect(() => {
    // Dragging a slider or colour changes this many times a second.
    const timer = window.setTimeout(
      () => window.history.replaceState(null, "", `?${query}`),
      200,
    );
    return () => window.clearTimeout(timer);
  }, [query]);

  const title =
    message ||
    (mode === "game"
      ? gameLabel(game)
      : scenario
        ? locales.en[`heistScenario_${scenario}`]
        : "Custom heist");
  const tunable = Object.entries(limits[game] ?? {});

  return (
    <>
      <header className="top">
        <div className="wrap">
          <a className="brand" href={storeLink("/", "header_logo")}>
            <img
              src={`${store}/brand/fa-logo-256.webp`}
              alt=""
              width="46"
              height="36"
            />
            FA Scripts
          </a>
          <nav aria-label="Links">
            <a href={storeLink("/scripts", "header")}>Scripts</a>
            <a href="https://docs.fascripts.com/scripts/fa-minigames/overview">
              Docs
            </a>
            <a href="https://github.com/FA-Scripts/fa_minigames">GitHub</a>
          </nav>
          <a
            className="button button--primary"
            href="https://github.com/FA-Scripts/fa_minigames/releases/latest"
          >
            <Icon name="download" />
            Download
          </a>
        </div>
      </header>

      <main className="wrap">
        <div className="intro">
          <h1>Minigames playground</h1>
          <p>
            Play {games.length} free FiveM minigames, chain them into a heist
            and copy the Lua.
          </p>
        </div>

        <section className="stage" aria-label="Game">
          <iframe ref={frame} title="Minigame" src={`${gamePage}?embed=1`} />
          <div className={`start${running ? " is-hidden" : ""}`}>
            <p role="status">
              <span key={title}>{title}</span>
            </p>
            {mode === "heist" && !message && (
              <small>{stages.map(gameLabel).join(", ")}</small>
            )}
            <button
              type="button"
              className="button button--primary"
              disabled={!ready}
              onClick={() =>
                void (mode === "game" ? startGame() : startHeist())
              }
            >
              <Icon name="play" />
              {message
                ? "Play again"
                : mode === "game"
                  ? "Play"
                  : "Start heist"}
            </button>
            <small className="touch">Some games need a keyboard.</small>
            {(mode === "game"
              ? game === "keypad"
              : stages.includes("keypad")) && (
              <small>The keypad code is 1234.</small>
            )}
          </div>
        </section>

        <aside aria-label="Settings">
          <div className="group">
            <Segments
              label="Mode"
              value={mode}
              options={["game", "heist"] as const}
              format={(value) => (value === "game" ? "Single game" : "Heist")}
              onChange={change(setMode)}
            />
            <Segments
              label="Difficulty"
              value={preset}
              options={levels}
              format={capitalize}
              onChange={(value) => {
                halt();
                setPreset(value);
                setOverrides({});
                if (scenario) {
                  setTimeOverride(undefined);
                  setFailsOverride(undefined);
                }
              }}
            />
          </div>

          {mode === "game" ? (
            <div className="group group--mode" key="game">
              <h2>Minigame</h2>
              <div className="chips" role="group" aria-label="Minigame">
                {games.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={name === game}
                    onClick={() => chooseGame(name)}
                  >
                    {gameLabel(name)}
                  </button>
                ))}
              </div>
              {tunable.map(([key, [min, max, integer]]) => {
                const base = Number(presets[game][preset][key]);
                return (
                  <Slider
                    key={key}
                    label={optionLabel(key)}
                    value={overrides[key] ?? base}
                    min={min}
                    max={max}
                    step={integer ? (max > 1000 ? 100 : 1) : max <= 4 ? 0.1 : 1}
                    onChange={(value) => {
                      halt();
                      setOverrides((current) => {
                        const { [key]: _, ...rest } = current;
                        return value === base
                          ? rest
                          : { ...rest, [key]: value };
                      });
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="group group--mode" key="heist">
              <h2>Scenario</h2>
              <div className="chips" role="group" aria-label="Scenario">
                {Object.keys(scenarios).map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={name === scenario}
                    onClick={() => {
                      halt();
                      setScenario(name);
                      setChain(scenarios[name].stages.map(newStage));
                      setTimeOverride(undefined);
                      setFailsOverride(undefined);
                    }}
                  >
                    {locales.en[`heistScenario_${name}`]}
                  </button>
                ))}
              </div>
              <ol className="chain" ref={chainList}>
                {chain.map(({ id, game: name }, position) => (
                  <li key={id}>
                    <Select
                      label={`Stage ${position + 1}`}
                      value={name}
                      options={games}
                      format={gameLabel}
                      onChange={(value) =>
                        editStages(
                          chain.map((item) =>
                            item.id === id ? { id, game: value } : item,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="button button--icon"
                      disabled={position === 0}
                      aria-label={`Move stage ${position + 1} up`}
                      onClick={() => {
                        const next = [...chain];
                        [next[position - 1], next[position]] = [
                          next[position],
                          next[position - 1],
                        ];
                        editStages(next);
                      }}
                    >
                      <Icon name="up" />
                    </button>
                    <button
                      type="button"
                      className="button button--icon"
                      disabled={stages.length === 1}
                      aria-label={`Remove stage ${position + 1}`}
                      onClick={() =>
                        editStages(chain.filter((item) => item.id !== id))
                      }
                    >
                      <Icon name="close" />
                    </button>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                className="button"
                disabled={stages.length >= maxStages}
                onClick={() =>
                  editStages([
                    ...chain,
                    newStage(
                      games.find((name) => !stages.includes(name)) ?? games[0],
                    ),
                  ])
                }
              >
                <Icon name="plus" />
                Add stage
              </button>
              <Slider
                label="Time limit"
                value={timeLimit}
                shown={`${timeLimit / 1000} s`}
                min={10000}
                max={600000}
                step={5000}
                onChange={change(setTimeOverride)}
              />
              <Slider
                label="Retries"
                value={maxFails}
                min={0}
                max={10}
                step={1}
                onChange={change(setFailsOverride)}
              />
            </div>
          )}

          <div className="group">
            <Segments
              label="Style"
              value={look.style}
              options={previewData.styles}
              format={capitalize}
              onChange={(style) => changeLook({ style })}
            />
            <Segments
              label="Language"
              value={look.locale}
              options={Object.keys(locales)}
              format={(value) => value.toUpperCase()}
              onChange={(locale) => changeLook({ locale })}
            />
            <div className="colors">
              <ColorPicker
                label="Accent"
                value={look.accent}
                swatches={accents}
                onChange={(accent) => changeLook({ accent })}
              />
              <ColorPicker
                label="Panel"
                value={look.main}
                swatches={panels}
                onChange={(main) => changeLook({ main })}
              />
            </div>
            <Switch
              label="Compact mode"
              checked={look.compact}
              onChange={(compact) => changeLook({ compact })}
            />
          </div>
        </aside>

        <section className="code">
          <div>
            <h2>Client Lua</h2>
            <CopyButton icon="copy" text={() => code}>
              Copy code
            </CopyButton>
            <CopyButton
              icon="link"
              text={() =>
                `${window.location.origin}${window.location.pathname}?${query}`
              }
            >
              Copy link
            </CopyButton>
          </div>
          <pre tabIndex={0}>
            <code>
              <LuaCode code={code} />
            </code>
          </pre>
        </section>
      </main>

      <section className="more wrap" aria-labelledby="more">
        <div>
          <h2 id="more">More for your server</h2>
          <a href={storeLink("/scripts", "all_scripts")}>
            All scripts <Icon name="arrow" />
          </a>
        </div>
        <ul>
          {products.map(({ path, image, name, text }) => (
            <li key={path}>
              <a href={storeLink(`/scripts/${path}`, `card_${path}`)}>
                <img src={`${store}/products/${image}`} alt="" loading="lazy" />
                <h3>{name}</h3>
                <p>{text}</p>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <footer className="wrap">
        <div>
          <img
            src={`${store}/brand/fa-logo-256.webp`}
            alt="FA Scripts"
            width="64"
            height="50"
            loading="lazy"
          />
          <p>
            FiveM scripts with configurable integrations and simple
            installation.
          </p>
        </div>
        <nav aria-label="Store">
          <h2>Store</h2>
          <a href={storeLink("/scripts", "footer")}>Scripts</a>
          <a href={storeLink("/updates", "footer")}>Updates</a>
        </nav>
        <nav aria-label="Help">
          <h2>Help</h2>
          <a href={storeLink("/support", "footer")}>Support</a>
          <a href="https://docs.fascripts.com">Docs</a>
          <a href="https://discord.gg/ePYv5V5b8w">Discord</a>
        </nav>
        <small>
          © {new Date().getFullYear()} FA Scripts. FA Minigames is released
          under the MIT License. Not affiliated with or endorsed by Rockstar
          Games, Take-Two Interactive or Cfx.re.
        </small>
      </footer>
    </>
  );
}

createRoot(document.getElementById("playground")!).render(<Playground />);
