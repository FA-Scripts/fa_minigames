Config = {}

Config.Locale = 'en'
Config.Debug = false

-- 'classic' = original industrial FA look, 'minimal' = flat FA look (like FA Pausemenu).
-- Can be overridden per call with `style = 'minimal'`.
Config.Style = 'classic'

-- Minigames grow automatically with the player's resolution (1080p = 100%).
-- This multiplies that size: 1.25 = 25% larger. Range 0.5-2.0, limited to what
-- fits on the screen. Can be overridden per call with `scale = 1.25`.
Config.Scale = 1.0

-- Hex colours only (#RRGGBB). These defaults apply to every minigame.
Config.Theme = {
    main = '#0B0B0F',
    accent = '#8D4FE8'
}

-- Short Web Audio cues for success, failure and errors. Volume is 0.0-1.0.
-- Can be overridden per call with `sounds = { enabled = false }`.
Config.Sounds = {
    enabled = true,
    volume = 0.6
}

-- Your own chains for exports.fa_minigames:Heist('name'). Names are lowercase;
-- a scenario called store, bank or jewelry replaces the bundled one.
-- Each stage is a game name or a table with `game`, `label` and its options.
Config.Scenarios = {
    -- atm = {
    --     title = 'ATM',
    --     stages = { 'wires', { game = 'binary', difficulty = 'easy', label = 'Override' } },
    --     presets = { medium = { timeLimit = 60000, maxFails = 1 } }
    -- }
}

-- Situations that automatically end an active minigame.
-- death returns reason 'cancelled'; the others return 'interrupted'.
Config.Interrupt = {
    death = true,
    ragdoll = false
}
