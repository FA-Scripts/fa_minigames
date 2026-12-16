Config = {}

Config.Locale = 'en'
Config.Debug = false

-- 'classic' = original industrial FA look, 'minimal' = flat FA look (like FA Pausemenu).
-- Can be overridden per call with `style = 'minimal'`.
Config.Style = 'classic'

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

-- Situations that automatically end an active minigame.
-- death returns reason 'cancelled'; the others return 'interrupted'.
Config.Interrupt = {
    death = true,
    ragdoll = false
}
