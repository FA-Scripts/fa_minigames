// Builds web/src/preview-data.json by executing the resource's real Lua files
// (shared/presets.lua, config.lua, locales/*.lua) with fengari, so the browser
// preview never drifts from what the client sends in-game.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import fengari from 'fengari';

const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;
const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const localeFiles = readdirSync(new URL('locales/', root))
  .filter((name) => name.endsWith('.lua'))
  .sort();

const encoder = `
local function encode(value)
  local kind = type(value)
  if kind == 'table' then
    local keys = {}
    for key in pairs(value) do keys[#keys + 1] = tostring(key) end
    table.sort(keys)
    local parts = {}
    for _, key in ipairs(keys) do
      local item = value[key]
      if item == nil then item = value[tonumber(key)] end
      parts[#parts + 1] = string.format('%q', key) .. ':' .. encode(item)
    end
    return '{' .. table.concat(parts, ',') .. '}'
  elseif kind == 'string' then
    return '"' .. value:gsub('[%c"\\\\]', function(char)
      return string.format('\\\\u%04x', string.byte(char))
    end) .. '"'
  elseif kind == 'number' then
    if math.type(value) == 'integer' then return string.format('%d', value) end
    return string.format('%.14g', value)
  elseif kind == 'boolean' then
    return tostring(value)
  end
  return 'null'
end
return encode({
  presets = FAMinigames.Presets,
  scenarios = FAMinigames.Scenarios,
  heistLimits = FAMinigames.HeistLimits,
  optionLimits = FAMinigames.OptionLimits,
  fallbackTheme = FAMinigames.FallbackTheme,
  theme = Config.Theme,
  sounds = Config.Sounds or FAMinigames.FallbackSounds,
  style = Config.Style or FAMinigames.FallbackStyle,
  scale = Config.Scale or FAMinigames.FallbackScale,
  fallbackScale = FAMinigames.FallbackScale,
  scaleLimits = FAMinigames.ScaleLimits,
  styles = FAMinigames.Styles,
  fallbackStyle = FAMinigames.FallbackStyle,
  locales = Locales
})
`;

const chunks = [
  ['shared/presets.lua', read('shared/presets.lua')],
  ['config.lua', read('config.lua')],
  ...localeFiles.map((name) => [`locales/${name}`, read(`locales/${name}`)]),
  ['encoder', encoder],
];

const state = lauxlib.luaL_newstate();
lualib.luaL_openlibs(state);
for (const [name, source] of chunks) {
  const status = lauxlib.luaL_loadbuffer(state, to_luastring(source), null, to_luastring(`@${name}`));
  if (status !== lua.LUA_OK || lua.lua_pcall(state, 0, name === 'encoder' ? 1 : 0, 0) !== lua.LUA_OK) {
    throw new Error(`Failed to execute ${name}: ${to_jsstring(lua.lua_tostring(state, -1))}`);
  }
}
const data = JSON.parse(to_jsstring(lua.lua_tostring(state, -1)));
lua.lua_close(state);

if (Object.keys(data.presets).length !== 20) throw new Error('Expected presets for twenty games');
if (!data.locales.en) throw new Error('The English locale is required');
for (const [name, locale] of Object.entries(data.locales)) {
  for (const key of Object.keys(data.locales.en)) {
    if (!(key in locale)) throw new Error(`Missing ${name} translation: ${key}`);
  }
}

const hex = /^#[0-9a-f]{6}$/i;
// Lua arrays come back as objects keyed "1", "2", ...
const list = (value) => Object.keys(value).sort((a, b) => a - b).map((key) => value[key]);
const styles = list(data.styles);
const mapValues = (value, fn) => Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fn(item)]));
for (const [name, scenario] of Object.entries(data.scenarios)) {
  scenario.stages = list(scenario.stages);
  for (const game of scenario.stages) {
    if (!data.presets[game]) throw new Error(`Scenario ${name} uses an unknown game: ${game}`);
  }
}
const style = styles.includes(String(data.style).toLowerCase()) ? String(data.style).toLowerCase() : data.fallbackStyle;

const theme = {
  main: hex.test(data.theme?.main ?? '') ? data.theme.main.toUpperCase() : data.fallbackTheme.main,
  accent: hex.test(data.theme?.accent ?? '') ? data.theme.accent.toUpperCase() : data.fallbackTheme.accent,
};

writeFileSync(new URL('web/src/preview-data.json', root), `${JSON.stringify({
  presets: data.presets,
  scenarios: data.scenarios,
  heistIntro: data.heistLimits.intro,
  optionLimits: mapValues(data.optionLimits, (limits) => mapValues(limits, list)),
  theme,
  fallbackTheme: data.fallbackTheme,
  sounds: data.sounds,
  style,
  scale: data.scale,
  fallbackScale: data.fallbackScale,
  scaleLimits: [data.scaleLimits[1], data.scaleLimits[2]],
  styles,
  fallbackStyle: data.fallbackStyle,
  locales: data.locales,
}, null, 2)}\n`);
