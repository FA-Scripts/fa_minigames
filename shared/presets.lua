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

-- UI size multiplier applied on top of the automatic resolution scaling.
FAMinigames.FallbackScale = 1.0
FAMinigames.ScaleLimits = { 0.5, 2.0 }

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
    pintumbler = {
        easy = { pins = 3, tolerance = 10, maxErrors = 3, bindingOrder = false, timeout = 60000 },
        medium = { pins = 4, tolerance = 7, maxErrors = 2, bindingOrder = true, timeout = 50000 },
        hard = { pins = 5, tolerance = 5, maxErrors = 1, bindingOrder = true, timeout = 45000 }
    },
    binary = {
        easy = { bits = 4, rounds = 1, maxErrors = 2, showValues = true, showSum = true, timeout = 40000 },
        medium = { bits = 6, rounds = 2, maxErrors = 1, showValues = true, showSum = false, timeout = 45000 },
        hard = { bits = 8, rounds = 3, maxErrors = 0, showValues = false, showSum = false, timeout = 50000 }
    },
    keysequence = {
        easy = { length = 5, keys = 4, timePerKey = 1500, maxErrors = 1, timeout = 30000 },
        medium = { length = 8, keys = 6, timePerKey = 1000, maxErrors = 0, timeout = 30000 },
        hard = { length = 10, keys = 8, timePerKey = 700, maxErrors = 0, timeout = 30000 }
    },
    buttonmash = {
        easy = { gain = 8, drain = 8, timeLimit = 10000, timeout = 14000 },
        medium = { gain = 6, drain = 14, timeLimit = 8000, timeout = 12000 },
        hard = { gain = 5, drain = 18, timeLimit = 7000, timeout = 11000 }
    },
    cardpairs = {
        easy = { pairs = 4, maxMistakes = 8, previewDuration = 1500, timeout = 60000 },
        medium = { pairs = 6, maxMistakes = 6, previewDuration = 1000, timeout = 60000 },
        hard = { pairs = 8, maxMistakes = 5, previewDuration = 0, timeout = 60000 }
    },
    drift = {
        easy = { count = 4, speed = 1, previewDuration = 3000, maxErrors = 1, timeout = 30000 },
        medium = { count = 5, speed = 1.4, previewDuration = 3000, maxErrors = 0, timeout = 30000 },
        hard = { count = 7, speed = 1.8, previewDuration = 3000, maxErrors = 0, timeout = 35000 }
    },
    wirecutting = {
        easy = { wires = 5, cuts = 1, maxErrors = 1, timeout = 30000 },
        medium = { wires = 6, cuts = 2, maxErrors = 0, timeout = 35000 },
        hard = { wires = 8, cuts = 3, maxErrors = 0, timeout = 40000 }
    },
    terminal = {
        easy = { entries = 12, rounds = 2, refreshInterval = 10000, timeLimit = 60000, timeout = 61000 },
        medium = { entries = 20, rounds = 3, refreshInterval = 10000, timeLimit = 60000, timeout = 61000 },
        hard = { entries = 28, rounds = 4, refreshInterval = 7000, timeLimit = 60000, timeout = 61000 }
    }
}

-- Ready-made chains for the Heist export. Add your own in Config.Scenarios.
-- timeLimit is shared by all stages; maxFails is how many failed stages may be
-- retried before the whole heist fails.
FAMinigames.Scenarios = {
    store = {
        stages = { 'lockpick', 'wires', 'safecracker' },
        presets = {
            easy = { timeLimit = 150000, maxFails = 2 },
            medium = { timeLimit = 110000, maxFails = 1 },
            hard = { timeLimit = 80000, maxFails = 0 }
        }
    },
    bank = {
        stages = { 'fingerprint', 'networkhack', 'wirecutting', 'drill' },
        presets = {
            easy = { timeLimit = 200000, maxFails = 2 },
            medium = { timeLimit = 150000, maxFails = 1 },
            hard = { timeLimit = 110000, maxFails = 1 }
        }
    },
    jewelry = {
        stages = { 'circuit', 'pintumbler', 'frequencytuning' },
        presets = {
            easy = { timeLimit = 160000, maxFails = 2 },
            medium = { timeLimit = 130000, maxFails = 1 },
            hard = { timeLimit = 100000, maxFails = 0 }
        }
    }
}

-- intro: how long the stage card is shown before each stage (milliseconds).
FAMinigames.HeistLimits = {
    stages = 10,
    maxFails = 10,
    timeLimit = { 10000, 1800000 },
    intro = 1600
}

-- { minimum, maximum, integer }
FAMinigames.OptionLimits = {
    networkhack = { size = { 4, 6, true }, previewDuration = { 500, 10000, true }, maxErrors = { 0, 10, true } },
    safecracker = { positions = { 1, 8, true }, tolerance = { 2, 20 }, maxErrors = { 0, 10, true } },
    frequencytuning = { rounds = { 1, 8, true }, tolerance = { 1, 15 }, holdDuration = { 250, 10000, true } },
    pintumbler = { pins = { 3, 7, true }, tolerance = { 2, 20 }, maxErrors = { 0, 10, true } },
    binary = { bits = { 3, 10, true }, rounds = { 1, 6, true }, maxErrors = { 0, 10, true } },
    keysequence = { length = { 3, 16, true }, keys = { 4, 8, true }, timePerKey = { 300, 5000, true }, maxErrors = { 0, 10, true } },
    buttonmash = { gain = { 1, 25 }, drain = { 0, 60 }, timeLimit = { 2000, 60000, true } },
    cardpairs = { pairs = { 3, 10, true }, maxMistakes = { 0, 50, true }, previewDuration = { 0, 10000, true } },
    drift = { count = { 3, 9, true }, speed = { 0.3, 4 }, previewDuration = { 1000, 10000, true }, maxErrors = { 0, 10, true } },
    wirecutting = { wires = { 4, 8, true }, cuts = { 1, 4, true }, maxErrors = { 0, 5, true } }
}
