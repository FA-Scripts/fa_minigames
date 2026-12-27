// Turns the playground settings into the export call a developer would write.
export type Preset = "easy" | "medium" | "hard";
export type Look = { style: string; accent: string; main: string; locale: string; compact: boolean };
export type LookDefaults = Omit<Look, "compact">;

const exportNames: Record<string, string> = {
  drill: "Drill", keypad: "Keypad", skillbar: "Skillbar", sequence: "Sequence", lockpick: "Lockpick",
  pattern: "Pattern", wires: "Wires", circuit: "Circuit", fingerprint: "Fingerprint", terminal: "Terminal",
  networkhack: "NetworkHack", safecracker: "Safecracker", frequencytuning: "FrequencyTuning",
  pintumbler: "PinTumbler", binary: "Binary", keysequence: "KeySequence", buttonmash: "ButtonMash",
  cardpairs: "CardPairs", drift: "Drift", wirecutting: "WireCutting",
};

function lookLines(look: Look, defaults: LookDefaults) {
  const lines: string[] = [];
  if (look.style !== defaults.style) lines.push(`style = '${look.style}'`);
  if (look.locale !== defaults.locale) lines.push(`locale = '${look.locale}'`);
  const theme = [
    look.main !== defaults.main && `main = '${look.main}'`,
    look.accent !== defaults.accent && `accent = '${look.accent}'`,
  ].filter(Boolean);
  if (theme.length) lines.push(`theme = { ${theme.join(", ")} }`);
  if (look.compact) lines.push("compact = true");
  return lines;
}

const table = (lines: string[]) => `{\n${lines.map((line) => `    ${line}`).join(",\n")}\n}`;

export function gameLua(game: string, preset: Preset, overrides: Record<string, number>, look: Look, defaults: LookDefaults) {
  const lines = [
    ...Object.entries(overrides).map(([key, value]) => `${key} = ${value}`),
    ...lookLines(look, defaults),
  ];
  const argument = lines.length ? table([`difficulty = '${preset}'`, ...lines]) : `'${preset}'`;
  const check = game === "keypad" ? "result.submitted" : "result.success";
  const note = game === "keypad" ? "-- check result.code on your server" : "-- validate on your server, then reward";
  return `local result = exports.fa_minigames:${exportNames[game]}(${argument})\n\nif ${check} then\n    ${note}\nend`;
}

export type HeistSetup = { scenario: string | null; stages: string[]; preset: Preset; timeLimit: number; maxFails: number };

export function heistLua(setup: HeistSetup, scenarioDefaults: { timeLimit: number; maxFails: number } | null, look: Look, defaults: LookDefaults) {
  const lines = [
    setup.scenario ? `scenario = '${setup.scenario}'` : `stages = { ${setup.stages.map((game) => `'${game}'`).join(", ")} }`,
    `difficulty = '${setup.preset}'`,
  ];
  if (setup.timeLimit !== scenarioDefaults?.timeLimit) lines.push(`timeLimit = ${setup.timeLimit}`);
  if (setup.maxFails !== scenarioDefaults?.maxFails) lines.push(`maxFails = ${setup.maxFails}`);
  lines.push(...lookLines(look, defaults));
  return `local result = exports.fa_minigames:Heist(${table(lines)})\n\nif result.success then\n    -- validate on your server, then reward\nelse\n    print(('Stopped after %d/%d: %s'):format(result.completed, result.total, result.reason))\nend`;
}
