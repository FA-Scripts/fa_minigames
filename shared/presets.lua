-- Shared minigame definitions. This file is the single source of truth for
-- presets, option limits and fallback colours: the client uses it at runtime
-- and web/scripts/sync-preview.mjs executes it to build the browser preview.
FAMinigames = FAMinigames or {}

FAMinigames.DefaultPreset = 'medium'

-- Used only when Config.Theme or a per-call theme is not a valid #RRGGBB colour.
FAMinigames.FallbackTheme = {
    main = '#0B0B0F',
    accent = '#8D4FE8'
}

-- Visual styles: 'classic' is the original industrial FA look, 'minimal' is the
-- flat FA look shared with FA Pausemenu.
FAMinigames.Styles = { 'classic', 'minimal' }
FAMinigames.FallbackStyle = 'classic'

FAMinigames.FallbackSounds = {
    enabled = true,
    volume = 0.6
}

-- Every session timeout is clamped to this range (milliseconds).
FAMinigames.TimeoutLimits = { 5000, 600000 }

FAMinigames.Presets = {
    drill = {
        easy = { difficulty = 1, timeout = 60000 },
        medium = { difficulty = 2, timeout = 45000 },
        hard = { difficulty = 4, timeout = 35000 }
    },
    keypad = {
        easy = { timeout = 45000 },
        medium = { timeout = 30000 },
        hard = { timeout = 20000 }
    },
    skillbar = {
        easy = { difficulty = 1, rounds = 2, timeout = 45000 },
        medium = { difficulty = 3, rounds = 3, timeout = 35000 },
        hard = { difficulty = 5, rounds = 4, timeout = 30000 }
    },
    sequence = {
        easy = { length = 3, previewInterval = 550, timeout = 45000 },
        medium = { length = 5, previewInterval = 420, timeout = 35000 },
        hard = { length = 7, previewInterval = 320, timeout = 30000 }
    },
    lockpick = {
        easy = { difficulty = 1, timeout = 45000 },
        medium = { difficulty = 3, timeout = 35000 },
        hard = { difficulty = 5, timeout = 30000 }
    },
    pattern = {
        easy = { length = 4, previewDuration = 2500, timeout = 45000 },
        medium = { length = 6, previewDuration = 1800, timeout = 35000 },
        hard = { length = 8, previewDuration = 1300, timeout = 30000 }
    },
    wires = {
        easy = { channels = 3, timeout = 45000 },
        medium = { channels = 4, timeout = 35000 },
        hard = { channels = 5, timeout = 30000 }
    },
    circuit = {
        easy = { size = 3, timeout = 60000 },
        medium = { size = 4, timeout = 50000 },
        hard = { size = 5, timeout = 40000 }
    },
    fingerprint = {
        easy = { slices = 3, timeout = 45000 },
        medium = { slices = 5, timeout = 35000 },
        hard = { slices = 7, timeout = 30000 }
    },
    networkhack = {
        easy = { size = 4, previewDuration = 3000, maxErrors = 2, timeout = 45000 },
        medium = { size = 5, previewDuration = 2200, maxErrors = 1, timeout = 40000 },
        hard = { size = 6, previewDuration = 1500, maxErrors = 0, timeout = 35000 }
    },
    safecracker = {
        easy = { positions = 3, tolerance = 10, maxErrors = 3, timeout = 60000 },
        medium = { positions = 4, tolerance = 7, maxErrors = 2, timeout = 55000 },
        hard = { positions = 5, tolerance = 4, maxErrors = 1, timeout = 50000 }
    },
    frequencytuning = {
        easy = { rounds = 1, tolerance = 8, holdDuration = 1000, timeout = 40000 },
        medium = { rounds = 2, tolerance = 5, holdDuration = 1500, timeout = 45000 },
        hard = { rounds = 3, tolerance = 3, holdDuration = 2000, timeout = 50000 }
    },
    terminal = {
        easy = { entries = 12, rounds = 2, refreshInterval = 10000, timeLimit = 60000, timeout = 61000 },
        medium = { entries = 20, rounds = 3, refreshInterval = 10000, timeLimit = 60000, timeout = 61000 },
        hard = { entries = 28, rounds = 4, refreshInterval = 7000, timeLimit = 60000, timeout = 61000 }
    }
}

-- { minimum, maximum, integer }
FAMinigames.OptionLimits = {
    networkhack = { size = { 4, 6, true }, previewDuration = { 500, 10000, true }, maxErrors = { 0, 10, true } },
    safecracker = { positions = { 1, 8, true }, tolerance = { 2, 20 }, maxErrors = { 0, 10, true } },
    frequencytuning = { rounds = { 1, 8, true }, tolerance = { 1, 15 }, holdDuration = { 250, 10000, true } }
}
