local activeGame
local activePromise
local activeTimeout
local activeValidator
local activeOwner
local activeSession
local activeHeist
local validatingRequest
local requestSequence = 0
local pendingKeypadResult
local queue = {}

local PRESETS = FAMinigames.Presets
local OPTION_LIMITS = FAMinigames.OptionLimits
local DEFAULT_PRESET = FAMinigames.DefaultPreset
local FALLBACK_THEME = FAMinigames.FallbackTheme
local FALLBACK_SOUNDS = FAMinigames.FallbackSounds
local TIMEOUT_LIMITS = FAMinigames.TimeoutLimits
local FALLBACK_SCALE = FAMinigames.FallbackScale
local SCALE_LIMITS = FAMinigames.ScaleLimits
local PLAYER_SCALE_KEY = 'fa_minigames:scale'
local HEIST_LIMITS = FAMinigames.HeistLimits
local FALLBACK_STYLE = FAMinigames.FallbackStyle
local STYLES = {}
for _, name in ipairs(FAMinigames.Styles) do STYLES[name] = true end

-- Options that only make sense on the Lua side and must never reach the NUI.
local LUA_ONLY_OPTIONS = {
    validate = true,
    canContinue = true,
    coords = true,
    maxDistance = true,
    queue = true
}

local function finiteNumber(value, fallback, minimum, maximum, integer)
    if type(value) ~= 'number' or value ~= value or value == math.huge or value == -math.huge then
        value = fallback
    end

    value = math.min(maximum, math.max(minimum, value))
    return integer and math.floor(value + 0.5) or value
end

local function normalizeHexColor(value, fallback)
    if type(value) ~= 'string' or not value:match('^#%x%x%x%x%x%x$') then
        return fallback
    end

    return value:upper()
end

-- Functions passed through exports from another resource arrive as callable
-- function-reference tables rather than plain Lua functions.
local function isCallable(value)
    if type(value) == 'function' then return true end
    local meta = type(value) == 'table' and getmetatable(value) or nil
    return type(meta) == 'table' and meta.__call ~= nil
end

local function readCoords(value)
    if value == nil then return nil end
    local ok, x, y, z = pcall(function() return value.x, value.y, value.z end)
    if ok and type(x) == 'number' and type(y) == 'number' and type(z) == 'number' then
        return { x = x, y = y, z = z }
    end
    return nil
end

local function normalizeStyle(configured, requested)
    if type(requested) == 'string' and STYLES[requested:lower()] then return requested:lower() end
    if type(configured) == 'string' and STYLES[configured:lower()] then return configured:lower() end
    return FALLBACK_STYLE
end

local function normalizeSounds(configured, requested)
    local base = type(configured) == 'table' and configured or {}
    local override = type(requested) == 'table' and requested or {}
    local enabled = base.enabled
    if type(enabled) ~= 'boolean' then enabled = FALLBACK_SOUNDS.enabled end
    if type(override.enabled) == 'boolean' then enabled = override.enabled end
    local volume = finiteNumber(base.volume, FALLBACK_SOUNDS.volume, 0, 1)
    if override.volume ~= nil then volume = finiteNumber(override.volume, volume, 0, 1) end

    return { enabled = enabled, volume = volume }
end

-- Personal UI size chosen with /minigamescale; 0.0 means it was never set.
local function readPlayerScale()
    local stored = GetResourceKvpFloat(PLAYER_SCALE_KEY)
    if type(stored) ~= 'number' or stored < SCALE_LIMITS[1] or stored > SCALE_LIMITS[2] then return 1.0 end
    return stored
end

local function normalizeOptions(game, options)
    local input = type(options) == 'table' and options or {}
    local requestedPreset = type(options) == 'string' and options or input.difficulty
    local presetName = type(requestedPreset) == 'string' and requestedPreset:lower() or DEFAULT_PRESET
    local gamePresets = PRESETS[game] or {}
    local resolvedPreset = gamePresets[presetName] and presetName or DEFAULT_PRESET
    local preset = gamePresets[resolvedPreset] or {}
    local normalized = {}

    for key, value in pairs(preset) do
        normalized[key] = value
    end

    for key, value in pairs(input) do
        if key ~= 'difficulty' or type(value) ~= 'string' then
            normalized[key] = value
        end
    end

    for key, limits in pairs(OPTION_LIMITS[game] or {}) do
        normalized[key] = finiteNumber(normalized[key], preset[key], limits[1], limits[2], limits[3])
    end

    if game == 'terminal' and input.timeLimit ~= nil and input.timeout == nil then
        normalized.timeout = finiteNumber(tonumber(normalized.timeLimit), 60000, 5000, 300000, true) + 1000
    end

    -- ButtonMash ends itself at timeLimit; keep the outer timeout a little longer.
    if game == 'buttonmash' and input.timeLimit ~= nil and input.timeout == nil then
        normalized.timeout = normalized.timeLimit + 4000
    end

    normalized.timeout = finiteNumber(tonumber(normalized.timeout), preset.timeout or 45000,
        TIMEOUT_LIMITS[1], TIMEOUT_LIMITS[2], true)

    local config = type(Config) == 'table' and Config or {}
    local configuredTheme = type(config.Theme) == 'table' and config.Theme or {}
    local requestedTheme = type(input.theme) == 'table' and input.theme or {}
    local mainColor = normalizeHexColor(configuredTheme.main, FALLBACK_THEME.main)
    local accentColor = normalizeHexColor(configuredTheme.accent, FALLBACK_THEME.accent)

    normalized.theme = {
        main = normalizeHexColor(requestedTheme.main, mainColor),
        accent = normalizeHexColor(requestedTheme.accent, accentColor)
    }
    normalized.sounds = normalizeSounds(config.Sounds, input.sounds)
    normalized.style = normalizeStyle(config.Style, input.style)
    local configuredScale = finiteNumber(config.Scale, FALLBACK_SCALE, SCALE_LIMITS[1], SCALE_LIMITS[2])
    local requestedScale = finiteNumber(input.scale, configuredScale, SCALE_LIMITS[1], SCALE_LIMITS[2])
    normalized.scale = finiteNumber(requestedScale * readPlayerScale(), FALLBACK_SCALE, SCALE_LIMITS[1], SCALE_LIMITS[2])

    local localeName = type(input.locale) == 'string' and input.locale or config.Locale
    local locales = type(Locales) == 'table' and Locales or {}
    local locale = type(locales[localeName]) == 'table' and locales[localeName] or locales.en
    normalized.locale = locale or {}
    normalized.localeName = localeName
    normalized.preset = resolvedPreset
    return normalized
end

local function finishGame(result)
    if not activePromise then return false end

    local requestId = activeTimeout
    local pending = activePromise
    activePromise = nil
    activeGame = nil
    activeTimeout = nil
    activeValidator = nil
    activeOwner = nil
    activeSession = nil
    validatingRequest = nil
    pendingKeypadResult = nil

    -- A heist keeps focus between stages and releases it when it ends.
    if not activeHeist then SetNuiFocus(false, false) end
    SendNUIMessage({ action = 'close', requestId = requestId })
    pending:resolve(result)
    return true
end

local function cancelActiveGame(reason)
    if not activePromise then return end

    -- A keypad code already accepted by the validator must not be turned into a
    -- cancellation just because the feedback animation was interrupted.
    if pendingKeypadResult then
        finishGame(pendingKeypadResult)
        return
    end

    finishGame({
        success = false,
        submitted = false,
        reason = reason or 'cancelled'
    })
end

local function cancelQueued(owner)
    for index = #queue, 1, -1 do
        if owner == nil or queue[index].owner == owner then
            queue[index].cancelled = true
            table.remove(queue, index)
        end
    end
end

local function waitForTurn(owner)
    local ticket = { owner = owner }
    queue[#queue + 1] = ticket

    while not ticket.cancelled and (activePromise or activeHeist or queue[1] ~= ticket) do
        Wait(100)
    end

    if ticket.cancelled then return false end
    table.remove(queue, 1)
    return true
end

local function interruptionReason(session)
    local interrupt = type(Config) == 'table' and type(Config.Interrupt) == 'table' and Config.Interrupt or {}
    local ped = PlayerPedId()

    if interrupt.death ~= false and IsEntityDead(ped) then
        return 'cancelled'
    end

    if interrupt.ragdoll == true and IsPedRagdoll(ped) then
        return 'interrupted'
    end

    if session.coords and session.maxDistance then
        local position = GetEntityCoords(ped)
        local dx = position.x - session.coords.x
        local dy = position.y - session.coords.y
        local dz = position.z - session.coords.z
        if dx * dx + dy * dy + dz * dz > session.maxDistance * session.maxDistance then
            return 'interrupted'
        end
    end

    if session.canContinue then
        local ok, allowed = pcall(session.canContinue)
        if not ok then
            print(('[fa_minigames] canContinue failed and will be ignored: %s'):format(tostring(allowed)))
            session.canContinue = nil
        elseif allowed == false then
            return 'interrupted'
        end
    end

    return nil
end

-- Returns nil once the caller may start, or the result to return instead.
local function acquire(owner, options)
    local wantsQueue = type(options) == 'table' and options.queue == true
    local busy = activePromise ~= nil or activeHeist ~= nil or #queue > 0

    if busy and (not wantsQueue or not waitForTurn(owner)) then
        return {
            success = false,
            submitted = false,
            reason = wantsQueue and 'cancelled' or 'busy'
        }
    end

    return nil
end

-- `heist` is the stage description for the NUI; its intro does not use up the
-- stage timeout.
local function playSession(game, options, owner, heist)
    local timeout = options.timeout + (heist and heist.intro or 0)
    requestSequence = requestSequence + 1
    local requestId = ('%s:%s:%s'):format(game, GetGameTimer(), requestSequence)
    local nuiOptions = {}

    for key, value in pairs(options) do
        if not LUA_ONLY_OPTIONS[key] and type(value) ~= 'function' then
            nuiOptions[key] = value
        end
    end

    activeGame = game
    activePromise = promise.new()
    activeTimeout = requestId
    activeOwner = owner
    activeValidator = game == 'keypad' and isCallable(options.validate) and options.validate or nil
    activeSession = {
        canContinue = isCallable(options.canContinue) and options.canContinue or nil,
        coords = readCoords(options.coords),
        maxDistance = type(options.maxDistance) == 'number' and options.maxDistance > 0 and options.maxDistance or nil
    }
    pendingKeypadResult = nil

    SetNuiFocus(true, true)
    SendNUIMessage({
        action = 'open',
        game = game,
        requestId = requestId,
        options = nuiOptions,
        heist = heist
    })

    SetTimeout(timeout, function()
        if activeTimeout ~= requestId then return end
        cancelActiveGame('timeout')
    end)

    local session = activeSession
    CreateThread(function()
        while activeTimeout == requestId do
            local reason = interruptionReason(session)
            if reason then
                cancelActiveGame(reason)
                return
            end
            Wait(250)
        end
    end)

    return Citizen.Await(activePromise)
end

local function runGame(game, options)
    -- Must be read before any yield: the invoking context is lost afterwards.
    local owner = GetInvokingResource and GetInvokingResource() or nil
    local refused = acquire(owner, options)
    if refused then return refused end

    return playSession(game, normalizeOptions(game, options), owner)
end

---@param options 'easy'|'medium'|'hard'|table|nil preset name or drill options
---@return table result `{ success: boolean, reason: string }`
local function drill(options)
    local result = runGame('drill', options)
    return {
        success = result.success == true,
        reason = result.reason or 'failed'
    }
end

---@param game string
---@param options table|nil
---@return table result `{ success: boolean, reason: string, data?: table }`
local function playStandardGame(game, options)
    local result = runGame(game, options)

    return {
        success = result.success == true,
        reason = result.reason or 'failed',
        data = type(result.data) == 'table' and result.data or nil
    }
end

---@param options 'easy'|'medium'|'hard'|table|nil preset name or keypad options
---@return table result `{ submitted: boolean, code?: string, reason: string }`
local function keypad(options)
    local result = runGame('keypad', options)
    local code = type(result.code) == 'string' and result.code:match('^%d%d%d%d$') and result.code or nil
    local validated = result.validated == true

    return {
        submitted = result.submitted == true and (validated or code ~= nil),
        code = code,
        reason = result.reason or 'cancelled',
        validated = validated,
        success = result.success == true,
        message = result.message
    }
end

local function skillbar(options) return playStandardGame('skillbar', options) end
local function sequence(options) return playStandardGame('sequence', options) end
local function lockpick(options) return playStandardGame('lockpick', options) end
local function pattern(options) return playStandardGame('pattern', options) end
local function wires(options) return playStandardGame('wires', options) end
local function circuit(options) return playStandardGame('circuit', options) end
local function fingerprint(options) return playStandardGame('fingerprint', options) end
local function terminal(options) return playStandardGame('terminal', options) end
local function networkhack(options) return playStandardGame('networkhack', options) end
local function safecracker(options) return playStandardGame('safecracker', options) end
local function frequencytuning(options) return playStandardGame('frequencytuning', options) end
local function pintumbler(options) return playStandardGame('pintumbler', options) end
local function binary(options) return playStandardGame('binary', options) end
local function keysequence(options) return playStandardGame('keysequence', options) end
local function buttonmash(options) return playStandardGame('buttonmash', options) end
local function cardpairs(options) return playStandardGame('cardpairs', options) end
local function drift(options) return playStandardGame('drift', options) end
local function wirecutting(options) return playStandardGame('wirecutting', options) end

local function releaseHeist()
    activeHeist = nil
    SendNUIMessage({ action = 'heistEnd' })
    SetNuiFocus(false, false)
end

-- Also covers the time between stages, when no minigame is open.
local function cancelHeist(reason)
    local heist = activeHeist
    if not heist then return end
    heist.stopReason = reason
    if activePromise then
        cancelActiveGame(reason)
    end
    if activeHeist == heist then releaseHeist() end
end

local function shortText(value)
    if type(value) ~= 'string' or value == '' or not utf8.len(value) then return nil end
    local cut = utf8.offset(value, 49)
    return cut and value:sub(1, cut - 1) or value
end

local function findScenario(name)
    if type(name) ~= 'string' then return nil end
    name = name:lower()
    local custom = type(Config) == 'table' and type(Config.Scenarios) == 'table' and Config.Scenarios or {}
    return custom[name] or FAMinigames.Scenarios[name], name
end

-- Options of the heist that every stage inherits unless it sets its own.
local HEIST_SHARED_OPTIONS = {
    'difficulty', 'style', 'scale', 'theme', 'locale', 'sounds', 'compact',
    'canContinue', 'coords', 'maxDistance'
}

local function readStages(list, input)
    if type(list) ~= 'table' or #list == 0 or #list > HEIST_LIMITS.stages then
        return nil, ('a heist needs 1-%d stages'):format(HEIST_LIMITS.stages)
    end

    local stages = {}
    for index, entry in ipairs(list) do
        local options = {}
        for _, key in ipairs(HEIST_SHARED_OPTIONS) do options[key] = input[key] end
        if type(entry) == 'table' then
            for key, value in pairs(entry) do options[key] = value end
        end

        local game = type(entry) == 'table' and entry.game or entry
        game = type(game) == 'string' and game:lower() or nil
        if not game or not PRESETS[game] then
            return nil, ('stage %d has an unknown game "%s"'):format(index, tostring(game))
        end

        local label = shortText(options.label)
        options.game, options.label, options.queue = nil, nil, nil
        stages[index] = { game = game, label = label, options = options }
    end
    return stages
end

---@param options string|table scenario name, or `{ scenario | stages, difficulty, timeLimit, maxFails, title, onStage, ... }`
---@return table result `{ success, reason, completed, total, fails, stages }`
local function heist(options)
    local owner = GetInvokingResource and GetInvokingResource() or nil
    local input = type(options) == 'table' and options or { scenario = options }

    local function result(success, reason, completed, total, fails, results)
        return {
            success = success,
            reason = reason,
            completed = completed or 0,
            total = total or 0,
            fails = fails or 0,
            stages = results or {}
        }
    end

    local scenario, scenarioName = findScenario(input.scenario)
    if input.scenario ~= nil and not scenario then
        print(('[fa_minigames] Heist: unknown scenario "%s"'):format(tostring(input.scenario)))
        return result(false, 'invalid')
    end
    scenario = scenario or {}

    local stages, problem = readStages(input.stages or scenario.stages, input)
    if not stages then
        print(('[fa_minigames] Heist: %s'):format(problem))
        return result(false, 'invalid')
    end

    local presetName = type(input.difficulty) == 'string' and input.difficulty:lower() or DEFAULT_PRESET
    local presets = type(scenario.presets) == 'table' and scenario.presets or {}
    local preset = presets[presetName] or presets[DEFAULT_PRESET] or {}

    local maxFails = finiteNumber(input.maxFails, preset.maxFails or 0, 0, HEIST_LIMITS.maxFails, true)
    local remaining = input.timeLimit
    if remaining == nil then remaining = preset.timeLimit end
    if type(remaining) == 'number' and remaining > 0 then
        remaining = finiteNumber(remaining, 120000, HEIST_LIMITS.timeLimit[1], HEIST_LIMITS.timeLimit[2], true)
    else
        remaining = nil
    end

    local refused = acquire(owner, input)
    if refused then return result(false, refused.reason, 0, #stages) end

    local session = { owner = owner }
    activeHeist = session

    local onStage = isCallable(input.onStage) and input.onStage or nil
    local stageList, results = {}, {}
    for index, stage in ipairs(stages) do
        stageList[index] = { game = stage.game, label = stage.label }
    end

    local fails, index = 0, 1

    local function finish(success, reason)
        if activeHeist == session then releaseHeist() end
        return result(success, reason, index - 1, #stages, fails, results)
    end

    while index <= #stages do
        local stage = stages[index]
        local entry = results[index]
        if not entry then
            entry = { game = stage.game, attempts = 0, success = false }
            results[index] = entry
        end
        entry.attempts = entry.attempts + 1

        local stageOptions = normalizeOptions(stage.game, stage.options)
        -- The heist clock may end a stage before the stage's own timeout.
        local clockEndsStage = remaining ~= nil and remaining <= stageOptions.timeout
        if clockEndsStage then stageOptions.timeout = remaining end

        local intro = HEIST_LIMITS.intro
        local startedAt = GetGameTimer() + intro
        local outcome = playSession(stage.game, stageOptions, owner, {
            index = index,
            title = shortText(input.title) or shortText(scenario.title),
            scenario = scenarioName,
            stages = stageList,
            fails = fails,
            maxFails = maxFails,
            retry = entry.attempts > 1,
            remaining = remaining,
            intro = intro
        })

        if remaining then
            remaining = math.max(0, remaining - math.max(0, GetGameTimer() - startedAt))
        end

        -- An unvalidated keypad only collects the code; the caller checks it.
        entry.success = outcome.success == true
            or (stage.game == 'keypad' and outcome.submitted == true and not outcome.validated)
        entry.reason = outcome.reason or 'failed'
        entry.data = type(outcome.data) == 'table' and outcome.data or nil
        entry.code = type(outcome.code) == 'string' and outcome.code or nil

        if session.stopReason then return finish(false, session.stopReason) end

        if entry.success then
            index = index + 1

            if onStage and index <= #stages then
                -- Hand control back so the resource can play an animation or
                -- move the player. The heist clock is paused meanwhile.
                SendNUIMessage({ action = 'heistEnd' })
                SetNuiFocus(false, false)
                local ok, allowed = pcall(onStage, index - 1, #stages, entry)
                if session.stopReason then return finish(false, session.stopReason) end
                if not ok then
                    print(('[fa_minigames] Heist onStage failed and will be ignored: %s'):format(tostring(allowed)))
                    onStage = nil
                elseif allowed == false then
                    return finish(false, 'interrupted')
                end
            end
        elseif entry.reason == 'cancelled' or entry.reason == 'interrupted' then
            return finish(false, entry.reason)
        elseif entry.reason == 'timeout' and clockEndsStage then
            return finish(false, 'timeout')
        else
            fails = fails + 1
            if fails > maxFails then return finish(false, 'failed') end
        end

        if remaining and remaining <= 0 and index <= #stages then
            return finish(false, 'timeout')
        end
    end

    return finish(true, 'completed')
end

local function cancel()
    cancelQueued()
    cancelHeist('cancelled')
    cancelActiveGame('cancelled')
end
local function isActive() return activePromise ~= nil or activeHeist ~= nil end

local DEBUG_GAMES = {
    drill = drill,
    keypad = keypad,
    skillbar = skillbar,
    sequence = sequence,
    lockpick = lockpick,
    pattern = pattern,
    wires = wires,
    circuit = circuit,
    fingerprint = fingerprint,
    terminal = terminal,
    networkhack = networkhack,
    safecracker = safecracker,
    frequencytuning = frequencytuning,
    pintumbler = pintumbler,
    binary = binary,
    keysequence = keysequence,
    buttonmash = buttonmash,
    cardpairs = cardpairs,
    drift = drift,
    wirecutting = wirecutting
}

local DEBUG_PRESETS = {
    easy = true,
    medium = true,
    hard = true
}

local function showMessage(message)
    print(('[fa_minigames] %s'):format(message))
    TriggerEvent('chat:addMessage', {
        color = { 141, 79, 232 },
        args = { 'FA Minigames', message }
    })
end

local function scaleText(key, value)
    local locales = type(Locales) == 'table' and Locales or {}
    local locale = type(locales[Config.Locale]) == 'table' and locales[Config.Locale] or {}
    local text = locale[key] or (locales.en or {})[key] or key
    local replacements = {
        scale = ('%.2f'):format(value),
        min = ('%.1f'):format(SCALE_LIMITS[1]),
        max = ('%.1f'):format(SCALE_LIMITS[2])
    }
    return (text:gsub('{(%w+)}', replacements))
end

-- Lets each player resize the minigames for themselves; stored on their PC.
RegisterCommand('minigamescale', function(_, args)
    local input = args[1] and args[1]:lower() or nil
    local message

    if input == 'reset' then
        DeleteResourceKvp(PLAYER_SCALE_KEY)
        message = scaleText('scaleReset', 1.0)
    else
        local value = input and tonumber((input:gsub(',', '.')))
        if value and value >= SCALE_LIMITS[1] and value <= SCALE_LIMITS[2] then
            SetResourceKvpFloat(PLAYER_SCALE_KEY, value + 0.0)
            message = scaleText('scaleSaved', value)
        else
            message = scaleText('scaleUsage', readPlayerScale())
        end
    end

    showMessage(message)
end, false)

TriggerEvent('chat:addSuggestion', '/minigamescale', scaleText('scaleHelp', 1.0), {
    { name = '0.5-2.0 | reset', help = scaleText('scaleHelp', 1.0) }
})

if Config.Debug == true then
    RegisterCommand('faminigame', function(_, args)
        local gameName = type(args[1]) == 'string' and args[1]:lower() or nil

        if gameName == 'heist' then
            CreateThread(function()
                local outcome = heist({ scenario = args[2] or 'store', difficulty = args[3] })
                showMessage(('Heist finished: success=%s, reason=%s, stages=%d/%d, fails=%d'):format(
                    tostring(outcome.success), outcome.reason, outcome.completed, outcome.total, outcome.fails
                ))
            end)
            return
        end

        local game = gameName and DEBUG_GAMES[gameName] or nil

        if not game then
            showMessage('Usage: /faminigame <game> [easy|medium|hard] [compact]')
            showMessage('Usage: /faminigame heist <store|bank|jewelry> [easy|medium|hard]')
            showMessage('Games: drill, keypad, skillbar, sequence, lockpick, pattern, wires, circuit, fingerprint, terminal, networkhack, safecracker, frequencytuning, pintumbler, binary, keysequence, buttonmash, cardpairs, drift, wirecutting')
            return
        end

        local preset = type(args[2]) == 'string' and args[2]:lower() or DEFAULT_PRESET

        if not DEBUG_PRESETS[preset] then
            showMessage(('Unknown difficulty "%s". Use easy, medium or hard.'):format(preset))
            return
        end

        local compactValue = type(args[3]) == 'string' and args[3]:lower() or nil
        local options = {
            difficulty = preset,
            compact = compactValue == 'compact' or compactValue == 'true' or compactValue == '1'
        }

        CreateThread(function()
            showMessage(('Starting %s (%s%s).'):format(
                gameName,
                preset,
                options.compact and ', compact' or ''
            ))

            local result = game(options)

            if gameName == 'keypad' then
                showMessage(('Keypad finished: submitted=%s, code=%s, reason=%s'):format(
                    tostring(result.submitted == true),
                    result.code or 'none',
                    result.reason or 'unknown'
                ))
                return
            end

            showMessage(('%s finished: success=%s, reason=%s'):format(
                gameName,
                tostring(result.success == true),
                result.reason or 'unknown'
            ))
        end)
    end, false)
end

exports('Drill', drill)
exports('Keypad', keypad)
exports('Skillbar', skillbar)
exports('Sequence', sequence)
exports('Lockpick', lockpick)
exports('Pattern', pattern)
exports('Wires', wires)
exports('Circuit', circuit)
exports('Fingerprint', fingerprint)
exports('Terminal', terminal)
exports('NetworkHack', networkhack)
exports('Safecracker', safecracker)
exports('FrequencyTuning', frequencytuning)
exports('PinTumbler', pintumbler)
exports('Binary', binary)
exports('KeySequence', keysequence)
exports('ButtonMash', buttonmash)
exports('CardPairs', cardpairs)
exports('Drift', drift)
exports('WireCutting', wirecutting)
exports('Heist', heist)
exports('Cancel', cancel)
exports('IsActive', isActive)

RegisterNUICallback('complete', function(data, cb)
    if type(data) ~= 'table' or not activePromise or data.game ~= activeGame or data.requestId ~= activeTimeout then
        cb({ ok = false })
        return
    end

    if activeGame ~= 'keypad' then
        cb({ ok = true })
        finishGame({
            success = data.success == true,
            reason = data.success == true and 'completed' or 'failed',
            data = type(data.data) == 'table' and data.data or nil
        })
        return
    end

    local code = type(data.code) == 'string' and data.code:match('^%d%d%d%d$') and data.code or nil

    if not code then
        cb({ ok = false, feedback = 'error', close = false })
        return
    end

    if pendingKeypadResult or validatingRequest == activeTimeout then
        cb({ ok = false, close = false })
        return
    end

    if activeValidator then
        local requestId = activeTimeout
        validatingRequest = requestId
        local validated, response = pcall(activeValidator, code)

        if activeTimeout ~= requestId then
            cb({ ok = false, close = true })
            return
        end

        validatingRequest = nil
        response = validated and type(response) == 'table' and response or {
            success = false,
            close = true,
            reason = 'failed'
        }

        local success = response.success == true
        local close = response.close ~= false

        if close then
            pendingKeypadResult = {
                submitted = true,
                validated = true,
                success = success,
                reason = response.reason or (success and 'completed' or 'failed'),
                message = response.message
            }
        end

        cb({
            ok = true,
            feedback = success and 'success' or 'error',
            close = close
        })
        return
    end

    cb({ ok = true, close = true })
    finishGame({
        submitted = true,
        code = code,
        reason = 'completed'
    })
end)

RegisterNUICallback('keypadFeedbackComplete', function(data, cb)
    if type(data) ~= 'table' or activeGame ~= 'keypad' or data.requestId ~= activeTimeout or not pendingKeypadResult then
        cb({ ok = false })
        return
    end

    cb({ ok = true })
    finishGame(pendingKeypadResult)
end)

RegisterNUICallback('cancel', function(data, cb)
    if type(data) ~= 'table' or not activePromise or data.requestId ~= activeTimeout then
        cb({ ok = false })
        return
    end

    cb({ ok = true })
    cancelActiveGame('cancelled')
end)

AddEventHandler('onResourceStop', function(resource)
    if resource == GetCurrentResourceName() then
        cancelQueued()
        cancelHeist('cancelled')
        cancelActiveGame('cancelled')
        SetNuiFocus(false, false)
        return
    end

    -- The resource that started (or queued) a minigame is gone: nobody is left
    -- to receive the result, so do not leave the player stuck in the NUI.
    cancelQueued(resource)
    if activeHeist and activeHeist.owner == resource then
        cancelHeist('cancelled')
    end
    if activePromise and activeOwner == resource then
        cancelActiveGame('cancelled')
    end
end)
