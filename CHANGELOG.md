# Changelog

All notable changes to this project are documented here.

## 1.4.0 - Unreleased

- Added the `Heist` export: several minigames played as one session with a stage bar, a shared time limit, retries and an `onStage` callback between stages.
- Added the `store`, `bank` and `jewelry` scenarios; add your own in `Config.Scenarios`.
- Added a browser playground for every minigame and for heists, with a Lua code generator and shareable links (`npm run build:playground`).
- `IsActive` also returns `true` between the stages of a heist.
- `/faminigame heist <scenario> [difficulty]` starts a heist in debug mode.

## 1.3.1 - 2026-12-22

- Minigames now scale with the player's resolution, so on 1440p and 4K they take up the same share of the screen as on 1080p. The size is limited to what fits on the screen.
- Added `Config.Scale` and per-call `scale` (0.5-2.0) to make the UI larger or smaller; the browser preview accepts `?scale=1.25`.
- Added `/minigamescale <0.5-2.0 | reset>`, which lets each player set and save their own UI size.

## 1.3.0 - 2026-12-16

- Added the `minimal` visual style: the flat FA look of FA Pausemenu with a plain surface, thin dividers, Montserrat and accent-only highlights, available in every game. Select it with `Config.Style = 'minimal'` or per call with `style = 'minimal'`; `classic` stays the default.
- The browser preview has a style selector and accepts `?style=minimal`.
- Added seven minigames, bringing the collection to 20, each with easy/medium/hard presets, option limits, EN/PL texts and both visual styles:
  - `PinTumbler`: lift pins to the shear line in binding order; the binding pin lifts slower and overshooting oversets it.
  - `Binary`: flip bits to build the target number over several rounds.
  - `KeySequence`: press a key sequence with a timer per key.
  - `ButtonMash`: tap a key to fill a draining charge bar before time runs out.
  - `CardPairs`: memory card matching with an optional preview.
  - `Drift`: memorize numbered nodes, then click them in order while they drift and bounce off each other.
  - `WireCutting`: trace tangled wires with repeating colours from numbered terminals and cut the listed ones in order.

## 1.2.0 - 2026-12-16

- Fixed Keypad losing an accepted code: Escape, timeout or another interruption during the success feedback now returns the validated result instead of `cancelled`.
- Sessions are cancelled when the resource that started them stops, so the player is no longer left stuck in the NUI.
- Validators and `canContinue` callbacks passed from other resources as function references are now accepted.
- The 600 s outer `timeout` cap now applies to every game.
- Fixed Lockpick reporting its result on every tick after finishing and keeping tension after focus loss; Skillbar ignores held-key auto-repeat; Drill completion uses the shared session guard.
- Terminal tokens are always four characters, and decoys are unique and never equal the target.
- NetworkHack and Circuit routes prefer moves towards the exit and are capped in length (e.g. 6 × 6 now 11-17 nodes instead of up to 35), making difficulty consistent between sessions.
- Added `Config.Interrupt` (death, ragdoll), per-call `canContinue`, `coords` + `maxDistance` (reason `interrupted`), `queue = true`, and the `IsActive` export.
- Added `Config.Sounds` and per-call `sounds` with cues for success, failure, errors and completed steps in every game.
- Compact mode now works in every game.
- Added keyboard controls for Sequence (1-6), Pattern (arrow keys + Enter) and Wires (click/Enter a lead, then its bus).
- Translated the remaining hard-coded Wires and Pattern labels.
- Presets, option limits and fallback colours moved to `shared/presets.lua`; the browser preview now executes the Lua files with fengari instead of parsing them with regular expressions, and lists every locale.

## 1.1.0 - 2026-11-05

- Fixed configurable theme colours across outlines, highlights, button states and tinted surfaces; removed root-level aliases that kept the default palette after per-session overrides.
- Limited gameplay focus outlines to explicit Tab navigation, preventing incidental rings after mouse/keyboard input while retaining keyboard navigation feedback.
- Fixed Safecracker direction enforcement: wrong turns are blocked and immediately penalized once per excursion, with visual feedback and keyboard/mouse regression coverage.
- Added NetworkHack, Safecracker and FrequencyTuning with easy/medium/hard presets, configurable mechanics, keyboard/mouse controls and diagnostic results.
- Replaced Circuit’s fixed route and rotation-only win condition with solvable randomized boards and real connectivity checks; move budgets include a valid solution.
- Scoped all NUI callbacks and close messages to unique sessions; rejected duplicate keypad submissions and stale validator responses after cancellation or timeout.
- Reset component state on each session and allowed Escape while keypad validation waits.
- Added complete Polish translations and translated accessibility labels.
- Expanded browser preview with preset/language selectors, restart, timeout and persistent result output; extended the debug command to all thirteen games.

## 1.0.0 - 2026-08-24

- Initial open-source release.
- Added Drill, Keypad, Skillbar, Sequence, Lockpick, Pattern, Wires, Circuit, Fingerprint and Terminal.
- Added a framework-independent client export API.
- Added browser mocks.
- Added global `main` and `accent` theme colours in `config.lua`.
- Added optional per-game theme overrides through the export options table.
- Added locale files with global and per-call locale selection.
- Added request identifiers and completion guards to reject stale or duplicate results.
- Added an opt-in debug mode with an in-game minigame test command.
- Added minigame screenshots and GitHub issue templates.
- Included the production NUI build in source releases.