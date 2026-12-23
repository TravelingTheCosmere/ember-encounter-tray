import { MODULE_ID, SETTINGS } from "./const.mjs";

function getSetting(key, fallback) {
  try {
    return game.settings.get(MODULE_ID, key);
  } catch {
    return fallback;
  }
}

export function isTrayEnabled() {
  return getSetting(SETTINGS.trayEnabled, true) !== false;
}

export function isTrayVisible() {
  return getSetting(SETTINGS.trayVisible, true) !== false;
}

export async function setTrayVisible(visible) {
  const settings = globalThis.game?.settings;
  if (typeof settings?.set !== "function") return Boolean(visible);
  await settings.set(MODULE_ID, SETTINGS.trayVisible, Boolean(visible));
  return Boolean(visible);
}

export function registerSettings({ onTrayChange } = {}) {
  game.settings.register(MODULE_ID, SETTINGS.trayEnabled, {
    name: "EET.Setting.Tray.Name",
    hint: "EET.Setting.Tray.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => onTrayChange?.()
  });

  game.settings.register(MODULE_ID, SETTINGS.trayVisible, {
    name: "EET.Setting.Visible.Name",
    hint: "EET.Setting.Visible.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => onTrayChange?.()
  });
}
