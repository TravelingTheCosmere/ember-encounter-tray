import { MODULE_ID, SYSTEM_ID, TEMPLATE_ROOT } from "./const.mjs";
import { bindGroupPrompts } from "./party/actions.mjs";
import { closeTray, refreshTray, renderTray, toggleTrayVisibility } from "./party/tray.mjs";
import { isTrayEnabled, registerSettings } from "./settings.mjs";

let refreshTimer = null;

function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTray();
  }, 50);
}

async function syncTray() {
  if (game.system.id !== SYSTEM_ID) return;
  try {
    if (isTrayEnabled()) await renderTray();
    else await closeTray();
  } catch (error) {
    console.error(`${MODULE_ID} | Tray render failed:`, error);
  }
}

function addSceneControl(controls) {
  const tool = {
    name: MODULE_ID,
    title: "EET.Control.Toggle",
    icon: "fa-solid fa-users",
    button: true,
    visible: true,
    onChange: () => {
      toggleTrayVisibility();
    }
  };

  if (Array.isArray(controls)) {
    const tokens = controls.find((entry) => entry.name === "token" || entry.name === "tokens");
    if (!tokens) return;
    tokens.tools = tokens.tools ?? [];
    if (!tokens.tools.some((entry) => entry.name === MODULE_ID)) tokens.tools.push(tool);
    return;
  }

  const group = controls?.tokens ?? controls?.token;
  if (!group) return;
  group.tools = group.tools ?? {};
  if (Array.isArray(group.tools)) {
    if (!group.tools.some((entry) => entry.name === MODULE_ID)) group.tools.push(tool);
    return;
  }
  group.tools[MODULE_ID] = tool;
}

function registerKeybinding() {
  game.keybindings.register(MODULE_ID, "toggleTray", {
    name: "EET.Keybinding.Toggle.Name",
    hint: "EET.Keybinding.Toggle.Hint",
    editable: [{ key: "KeyT", modifiers: ["Shift"] }],
    onDown: () => {
      toggleTrayVisibility();
      return true;
    }
  });
}

function registerApi() {
  const module = game.modules.get(MODULE_ID);
  if (!module) return;
  module.api = {
    renderTray,
    closeTray,
    refreshTray,
    toggleTrayVisibility
  };
}

Hooks.once("init", () => {
  registerSettings({ onTrayChange: () => syncTray() });
  registerKeybinding();
  foundry.applications.handlebars.loadTemplates([
    `${TEMPLATE_ROOT}/party/tray.hbs`
  ]);
  registerApi();
});

Hooks.once("ready", async () => {
  if (game.system.id !== SYSTEM_ID) {
    console.warn(`${MODULE_ID} | Requires the Crucible system.`);
    return;
  }
  registerApi();
  await syncTray();
});

Hooks.on("getSceneControlButtons", (controls) => addSceneControl(controls));

Hooks.on("renderChatMessageHTML", (_message, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  bindGroupPrompts(root);
});

Hooks.on("renderChatMessage", (_message, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  bindGroupPrompts(root);
});

const REFRESH_HOOKS = [
  "controlToken",
  "updateActor",
  "createItem",
  "updateItem",
  "deleteItem",
  "createActiveEffect",
  "updateActiveEffect",
  "deleteActiveEffect",
  "updateUser",
  "deleteActor",
  "deleteToken",
  "updateCombat",
  "combatStart",
  "createCombatant",
  "combatTurnChange",
  "deleteCombat",
  "canvasReady",
  "updateScene",
  "targetToken",
  "updateCombatant",
  "deleteCombatant"
];

for (const hook of REFRESH_HOOKS) {
  Hooks.on(hook, () => refreshSoon());
}

Hooks.on("canvasTearDown", () => {
  // Group Move and Vistas tear the canvas down. Keep the tray mounted on #interface.
  refreshSoon();
});
