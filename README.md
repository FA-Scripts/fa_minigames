# FA Minigames

![License](https://img.shields.io/github/license/FA-Scripts/fa_minigames)
![Release](https://img.shields.io/github/v/release/FA-Scripts/fa_minigames)

**A free, standalone collection of 13 interactive minigames for FiveM.**

Easily integrate customizable minigames into your server with simple client-side exports. From lockpicking and drilling to network hacking and safecracking, FA Minigames provides ready-to-use gameplay interactions without requiring a specific framework.

## Features

- **13 unique minigames** with different gameplay mechanics
- **Framework-independent**, compatible with ESX, QBCore, Qbox, and standalone servers
- **3 difficulty presets** (Easy, Medium, Hard) with per-option overrides
- **Theme customization**, including global and per-call colors
- **Multi-language support**, including English and Polish
- **Compact mode** for every minigame
- **Simple Lua exports** with structured results
- **Built-in debug command** for testing minigames in-game

## Requirements

No framework, inventory, or database dependencies are required. `ox_lib` is only used in the Keypad validation example and can be replaced with any server callback system.

## Table of contents

- [Available games](#available-games)
- [Preview](#preview)
- [Installation](#installation)
- [Basic usage](#basic-usage)
- [Difficulty presets](#difficulty-presets)
- [Complete options reference](#complete-options-reference)
- [Visual style](#visual-style)
- [Theme configuration](#theme-configuration)
- [Locales](#locales)
- [Compact presentation](#compact-presentation)
- [Sounds](#sounds)
- [Interruptions and queueing](#interruptions-and-queueing)
- [Result contracts](#result-contracts)
- [Security boundary](#security-boundary)
- [Troubleshooting](#troubleshooting)
- [Debugging](#debugging)
- [Development](#development)
- [Contributing](#contributing)
- [License](#license)

## Available games

| Export | Player objective |
| --- | --- |
| `Drill` | Balance pressure, drill speed, and heat to clear four pins. |
| `Keypad` | Enter and optionally validate a four-digit code. |
| `Skillbar` | Stop a moving marker inside the target area. |
| `Sequence` | Repeat the displayed button sequence. |
| `Lockpick` | Find the lock's binding angle and apply tension. |
| `Pattern` | Memorize and recreate a highlighted grid pattern. |
| `Wires` | Drag (or click) leads between matching labeled channels. |
| `Circuit` | Rotate tiles into one connected route. |
| `Fingerprint` | Align horizontal fingerprint slices. |
| `Terminal` | Find requested terminal tokens across multiple traces. |
| `NetworkHack` | Memorize a safe route, then navigate adjacent network nodes. |
| `Safecracker` | Find dial binding positions while alternating turn direction. |
| `FrequencyTuning` | Match reference frequency and phase, then hold the signal steady. |

## Preview

| | | |
| --- | --- | --- |
| **Drill**<br>![Drill minigame](docs/images/drill.png) | **Keypad**<br>![Keypad minigame](docs/images/keypad.png) | **Skillbar**<br>![Skillbar minigame](docs/images/skillbar.png) |
| **Sequence**<br>![Sequence minigame](docs/images/sequence.png) | **Lockpick**<br>![Lockpick minigame](docs/images/lockpick.png) | **Pattern**<br>![Pattern minigame](docs/images/pattern.png) |
| **Wires**<br>![Wires minigame](docs/images/wires.png) | **Circuit**<br>![Circuit minigame](docs/images/circuit.png) | **Fingerprint**<br>![Fingerprint minigame](docs/images/fingerprint.png) |
| **Terminal**<br>![Terminal minigame](docs/images/terminal.png) | **FrequencyTuning**<br>![Frequency Tuning minigame](docs/images/frequencytuning.png) | **Safecracker**<br>![Safecracker minigame](docs/images/safecracker.png) |
| **NetworkHack**<br>![Network Hack minigame](docs/images/networkhack.png) | | |

## Installation

1. Download `fa_minigames.zip` from the [latest release](https://github.com/FA-Scripts/fa_minigames/releases/latest) and extract it into your server's resources directory (it already contains the `fa_minigames` folder), or clone this repository there.
2. Keep the folder name `fa_minigames`, or update every export call if you rename it.
3. Start `fa_minigames` before resources that use its exports.

```cfg
ensure fa_minigames
ensure your_resource
```

The resource needs `web/dist/index.html` and `web/dist/assets`. The release zip contains only the runtime files, including a fresh NUI build. If you clone the repository instead, build the NUI first (see [Web development](#web-development)), otherwise you will get an "NUI missing" error.

Restart the server and verify one export in-game before integrating rewards or progression.

## Basic usage

Exports wait for the player to finish and return a result table to the calling client coroutine.

**client.lua**

```lua
local result = exports.fa_minigames:Skillbar({
    difficulty = 3,
    rounds = 4,
    timeout = 30000
})

if result.success then
    -- Ask your server to validate and complete the owning action.
    TriggerServerEvent('my_resource:skillbarDone')
else
    print(('Minigame stopped: %s'):format(result.reason))
end
```

**server.lua**

```lua
RegisterNetEvent('my_resource:skillbarDone', function()
    local src = source
    -- Do NOT trust this event alone. Check here:
    -- distance to target, cooldown, required item, current state.
    -- Only then grant the reward.
end)
```

A client event can be forged, so the server must always verify the conditions independently. See [Security boundary](#security-boundary).

Only one session can run at a time. A concurrent call returns `reason = 'busy'`, unless it passes `queue = true` (see [Interruptions and queueing](#interruptions-and-queueing)). Check for a running session with `exports.fa_minigames:IsActive()`. Cancel the current session (and every queued call) with `exports.fa_minigames:Cancel()`. The player can also cancel with Escape, including while a keypad validator is waiting. If the resource that started a session stops, the session is cancelled automatically.

## Difficulty presets

Every game accepts `'easy'`, `'medium'`, or `'hard'`. Calling an export without arguments uses `medium`.

```lua
local result = exports.fa_minigames:Circuit('easy')
```

An options table can select a preset and override individual values:

```lua
local result = exports.fa_minigames:Terminal({
    difficulty = 'hard',
    refreshInterval = 10000,
    timeLimit = 60000
})
```

In the table below, "difficulty N" refers to the numeric `difficulty` option.

| Game | Easy | Medium | Hard |
| --- | --- | --- | --- |
| Drill | difficulty 1 | difficulty 2 | difficulty 4 |
| Keypad | 45 s timeout | 30 s timeout | 20 s timeout |
| Skillbar | difficulty 1, 2 rounds | difficulty 3, 3 rounds | difficulty 5, 4 rounds |
| Sequence | 3 inputs, slower preview | 5 inputs | 7 inputs, faster preview |
| Lockpick | difficulty 1 | difficulty 3 | difficulty 5 |
| Pattern | 4 cells, 2.5 s preview | 6 cells, 1.8 s preview | 8 cells, 1.3 s preview |
| Wires | 3 channels | 4 channels | 5 channels |
| Circuit | 3 × 3 | 4 × 4 | 5 × 5 |
| Fingerprint | 3 slices | 5 slices | 7 slices |
| Terminal | 12 entries, 2 traces | 20 entries, 3 traces | 28 entries, 4 traces |
| NetworkHack | 4 × 4, 3 s preview, 2 errors | 5 × 5, 2.2 s preview, 1 error | 6 × 6, 1.5 s preview, no errors |
| Safecracker | 3 positions, ±10°, 3 errors | 4 positions, ±7°, 2 errors | 5 positions, ±4°, 1 error |
| FrequencyTuning | 1 round, 8% tolerance, 1 s hold | 2 rounds, 5% tolerance, 1.5 s hold | 3 rounds, 3% tolerance, 2 s hold |

## Complete options reference

All time values are in milliseconds. Numeric values are clamped to the ranges below, and non-numeric values fall back to the selected preset. The outer `timeout` of every game is clamped to 5000–600000 ms.

Common options accepted by every options table:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `difficulty` | preset string or supported number | `medium` | Selects a preset; numeric difficulty is supported by Drill, Skillbar, and Lockpick. |
| `timeout` | number | preset-specific | Maximum lifetime of the complete session. |
| `locale` | string | `Config.Locale` | Selects a table from `Locales`. |
| `style` | `'classic'` or `'minimal'` | `Config.Style` | Visual style, see [Visual style](#visual-style). |
| `theme` | table | `Config.Theme` | Per-call `main` and `accent` overrides. |
| `compact` | boolean | `false` | Smaller presentation, see [Compact presentation](#compact-presentation). |
| `sounds` | table | `Config.Sounds` | Per-call `enabled` and `volume` (0.0–1.0) overrides. |
| `queue` | boolean | `false` | Wait for the active session instead of returning `busy`. |
| `canContinue` | function | — | Called every 250 ms; returning `false` ends the session with `interrupted`. |
| `coords` + `maxDistance` | vector3 + number | — | Ends the session with `interrupted` once the player is farther than `maxDistance` from `coords`. |

Game-specific options and safe ranges:

| Export | Options |
| --- | --- |
| `Drill` | `difficulty` 1–5, `timeout` |
| `Keypad` | `title` up to 32 characters, `timeout`, client-only `validate(code)` |
| `Skillbar` | `difficulty` 1–5, `rounds` 1–8, `timeout` |
| `Sequence` | `length` 3–9, `previewInterval` 220–900, `timeout` |
| `Lockpick` | `difficulty` 1–5, `timeout` |
| `Pattern` | `length` 3–9, `previewDuration` 800–5000, `timeout` |
| `Wires` | `channels` 3–5, `timeout` |
| `Circuit` | `size` 3–5, `timeout` |
| `Fingerprint` | `slices` 3–7, `timeout` |
| `Terminal` | `entries` 12–30, `rounds` 1–6, `refreshInterval` 1000–60000, `timeLimit` 5000–300000, `timeout` |
| `NetworkHack` | `size` 4–6, `previewDuration` 500–10000 ms, `maxErrors` 0–10 |
| `Safecracker` | `positions` 1–8, `tolerance` 2–20 degrees, `maxErrors` 0–10 |
| `FrequencyTuning` | `rounds` 1–8, `tolerance` 1–15 percent of each 0–100 slider, `holdDuration` 250–10000 ms |

Default outer `timeout` per preset:

| Export | Easy | Medium | Hard |
| --- | --- | --- | --- |
| `Keypad` | 45 s | 30 s | 20 s |
| `NetworkHack` | 45 s | 40 s | 35 s |
| `Safecracker` | 60 s | 55 s | 50 s |
| `FrequencyTuning` | 40 s | 45 s | 50 s |

Example calls:

```lua
local network = exports.fa_minigames:NetworkHack({
    difficulty = 'hard',
    previewDuration = 2500,
    locale = 'pl'
})
local safe = exports.fa_minigames:Safecracker('medium')
local signal = exports.fa_minigames:FrequencyTuning({
    difficulty = 'easy',
    rounds = 2,
    holdDuration = 1500,
    timeout = 60000
})
```

### Error handling (`maxErrors`)

Applies to `NetworkHack` and `Safecracker`. `maxErrors` is the number of mistakes allowed; the next mistake fails the game. `maxErrors = 0` means no mistakes are tolerated.

### NetworkHack

- **Controls:** mouse, or arrow keys + Enter.
- **Rules:** memorize the numbered route (it includes the start node), then select nodes in order.
- **Mistakes:** selecting an adjacent node that is not the next route node counts as an error. Non-adjacent and already completed nodes are ignored.

### Safecracker

- **Controls:** A/D, drag the dial, or arrow keys on the focused dial. Enter or the confirm button submits a position.
- **Rules:** you can only turn in the indicated direction. Each confirmation also checks the approach direction.
- **Mistakes:** turning the wrong way counts as one error per excursion. Holding the wrong key does not use up more attempts. Turning correctly re-arms the penalty.
- **Failed confirmation:** completed positions are kept.

### FrequencyTuning

- **Controls:** sliders with mouse, arrow keys, Home, and End.
- **Rules:** keep both sliders within tolerance continuously for `holdDuration`.
- **Reset:** leaving tolerance (or suspending the browser) restarts the hold.

### Sequence, Pattern and Wires

- **Sequence:** mouse, or keys 1–6 (top row or numpad).
- **Pattern:** mouse, or Tab into the grid, arrow keys to move and Enter/Space to select.
- **Wires:** drag a lead onto a bus, or click (Enter/Space) a lead and then its bus.

### Terminal

- **Defaults:** 10 s table refresh, 60 s internal time limit, 61 s outer timeout.
- **Note:** when overriding both, keep `timeout` slightly longer than `timeLimit`, otherwise the game closes immediately when the outer timeout expires.

## Visual style

Two styles are included and both use the colours from [Theme configuration](#theme-configuration):

- `classic`: the original industrial FA look with metal panels, screws and monospace labels.
- `minimal`: the flat FA look shared with FA Pausemenu. It uses a plain surface, thin dividers, the Montserrat font and the accent colour only for active elements.

```lua
Config.Style = 'minimal'

-- or for a single call
local result = exports.fa_minigames:Circuit({ difficulty = 'hard', style = 'minimal' })
```

Unknown values fall back to `Config.Style`, then to `classic`. Montserrat is bundled under the SIL Open Font License (`web/dist/fonts/OFL-Montserrat.txt`).

## Theme configuration

Set global colors in `config.lua`. Values use the `#RRGGBB` format.

```lua
Config.Theme = {
    main = '#0B0B0F',
    accent = '#8D4FE8'
}
```

`main` controls the primary dark surfaces. `accent` controls actions, active states, highlights, traces, and scan graphics. The NUI derives additional shades and selects readable text for light or dark accents.

Override either color for one call without rebuilding the NUI:

```lua
local result = exports.fa_minigames:Skillbar({
    difficulty = 'medium',
    theme = {
        main = '#101820',
        accent = '#00B8D9'
    }
})
```

Invalid colors fall back to the configured defaults. The visual system is designed around a dark `main` surface.

## Locales

English (`en`) and Polish (`pl`) are included. Set the default locale in `config.lua` with `Config.Locale = 'en'`. Locale files live in the `locales` folder. To add a language, copy `locales/en.lua`, change the table key, translate every value, and select it globally or per call.

```lua
Locales.de = {
    cancel = 'ABBRECHEN',
    confirm = 'BESTÄTIGEN',
    -- Copy and translate the remaining keys from locales/en.lua.
}

local result = exports.fa_minigames:Lockpick({ locale = 'de' })
```

Placeholders such as `{round}`, `{rounds}`, `{pin}`, and `{durability}` must remain in translated strings. Missing entries use the English fallback embedded in the NUI.

## Compact presentation

Every game accepts `compact = true`. Compact mode hides the surrounding frame and secondary information (eyebrow, instructions, hints); the game controls keep their normal size. `Skillbar`, `Sequence`, `Lockpick`, and `Pattern` additionally use a narrower panel.

```lua
local result = exports.fa_minigames:Lockpick({
    difficulty = 'hard',
    compact = true,
    timeout = 25000
})
```

## Sounds

Games play short synthesized cues (success, failure, errors and completed steps). Configure them globally in `config.lua` or per call:

```lua
Config.Sounds = {
    enabled = true,
    volume = 0.6
}

local result = exports.fa_minigames:Wires({ sounds = { enabled = false } })
```

## Interruptions and queueing

`Config.Interrupt` ends an active session automatically. Death returns `reason = 'cancelled'`; every other interruption returns `reason = 'interrupted'`.

```lua
Config.Interrupt = {
    death = true,
    ragdoll = false
}
```

Per call, end a session when the player walks away or when your own condition fails (for example being cuffed in your framework):

```lua
local result = exports.fa_minigames:Lockpick({
    difficulty = 'hard',
    coords = GetEntityCoords(PlayerPedId()),
    maxDistance = 3.0,
    canContinue = function()
        return not LocalPlayer.state.isCuffed
    end
})
```

Pass `queue = true` to chain sessions instead of receiving `busy`. Queued calls start in order once the active session ends; `Cancel()` or stopping the calling resource drops them with `reason = 'cancelled'`.

```lua
local first = exports.fa_minigames:Circuit({ difficulty = 'easy', queue = true })
```

## Result contracts

`Skillbar`, `Sequence`, `Lockpick`, `Pattern`, `Wires`, `Circuit`, `Fingerprint`, `Terminal`, `NetworkHack`, `Safecracker`, and `FrequencyTuning` return:

```lua
{
    success = boolean,
    reason = 'completed' | 'failed' | 'cancelled' | 'timeout' | 'interrupted' | 'busy',
    data = table | nil
}
```

`NetworkHack`, `Safecracker`, and `FrequencyTuning` also include `data.completedStages` and `data.elapsedMs`. `NetworkHack` and `Safecracker` additionally include `data.errors`. Cancellation, timeout, and `busy` may return no `data`.

> ⚠️ `data` contains diagnostic details such as completed rounds, remaining durability, aligned slices, or selected cells. It is **not** authoritative server state. Never use it to grant rewards.

### Drill

`Drill` returns `success` and `reason` using the same `reason` values as above.

```lua
local result = exports.fa_minigames:Drill('medium')

if result.success then
    -- Ask your server to validate and complete the owning action.
end
```

### Keypad

Without a validator, `Keypad` returns the submitted code plus `submitted`, `success`, `validated`, `reason`, and optional `message` fields.

```lua
local result = exports.fa_minigames:Keypad({
    title = 'Safe',
    timeout = 30000
})

if result.submitted then print(result.code) end
```

Never send the correct code to the NUI. Validate it through the server owned by your consuming resource:

```lua
local result = exports.fa_minigames:Keypad({
    title = 'Safe',
    timeout = 30000,
    validate = function(code)
        -- This example uses ox_lib's callback. Replace it with any server callback you prefer.
        local response = lib.callback.await('my_resource:validateCode', false, code)

        return {
            success = response.success == true,
            close = response.success == true,
            reason = response.success and 'completed' or 'failed',
            message = response.message
        }
    end
})
```

Returning `close = false` clears an invalid entry and keeps the keypad open.

## Security boundary

A successful client minigame is player input, not authority to grant rewards or complete protected state. The consuming server must validate:

- player permissions and role,
- distance and target identity,
- current gameplay state,
- attempts, cooldowns, and rate limits,
- required items and inventory capacity,
- rewards and every persistent change.

Keep correct keypad codes, reward values, webhooks, and secrets server-side.

## Troubleshooting

- **Export missing:** start `fa_minigames` before its consumer and use exact export casing.
- **NUI missing:** confirm `web/dist/index.html` and the built assets are present, then inspect the first client-console error.
- **`busy` result:** wait for the active session, pass `queue = true`, or call `Cancel()` before starting a replacement.
- **Immediate close:** verify that `timeout` is in milliseconds; Terminal's outer timeout should exceed `timeLimit`.
- **Insecure reward:** move the owning decision to the server; a client success must not grant money, items, access, or progression.

Bug reports should include the version, FiveM artifact, game build, resource order, exact export call, reproduction steps, and the first relevant error. Remove secrets from logs.

## Debugging

Set `Config.Debug = true` in `config.lua`, restart the resource, then use:

```text
/faminigame <game> [easy|medium|hard] [compact]
```

Examples:

```text
/faminigame drill medium
/faminigame skillbar easy compact
/faminigame lockpick hard compact
```

The command is only registered while debug mode is enabled. Its start and result messages appear in the F8 console and, when the standard `chat` resource is running, in chat. Keep `Config.Debug = false` on production servers.

Valid game names are `drill`, `keypad`, `skillbar`, `sequence`, `lockpick`, `pattern`, `wires`, `circuit`, `fingerprint`, `terminal`, `networkhack`, `safecracker`, and `frequencytuning`. Compact mode works with every game.

## Development

This section is for contributors who want to modify the NUI.

### Web development

```powershell
cd web
npm.cmd install
npm.cmd run dev
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
```

Use query parameters to open browser mocks:

```text
?game=terminal
?game=networkhack&preset=hard&locale=pl
?game=lockpick&compact=true
?game=keypad&main=101820&accent=00B8D9
?game=circuit&style=minimal
```

The preview toolbar selects the game, preset, language, and style; restarts create a fresh session, and results remain visible after completion. Browser presets, the default theme and translations are generated by `scripts/sync-preview.mjs`, which executes `shared/presets.lua`, `config.lua`, and every `locales/*.lua` file with fengari before dev, tests, typecheck, and build. Every locale must contain all English keys. Restart dev after editing these Lua files.

The browser keypad accepts `1234` as its preview success code.

### Publishing a release

1. Bump `version` in `fxmanifest.lua` (and `web/package.json`) and add a `## x.y.z - date` section to `CHANGELOG.md`.
2. Commit, then push a matching tag: `git tag v1.2.0` and `git push origin v1.2.0`.

The [Release workflow](.github/workflows/release.yml) builds the NUI from source, packs only the runtime files (`fxmanifest.lua`, `config.lua`, `client`, `shared`, `locales`, `web/dist`, `LICENSE`, `README.md`) into `fa_minigames.zip` with a top-level `fa_minigames` folder, and attaches it to the release. If the release does not exist yet, it is created with the matching CHANGELOG section as notes. Publishing a release from the GitHub UI triggers the same packaging, and the workflow can be re-run manually for an existing tag. It fails if the tag does not match the `fxmanifest.lua` version or if a file referenced by the manifest is missing.

Browser mocks and static builds do not prove NUI focus, FiveM callbacks, resource-stop cleanup, or live gameplay. Test changed interactions in FiveM before publishing a release.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Keep contributions focused, framework-independent, and compatible with the shared session/result contract.

## License

[MIT](LICENSE)
