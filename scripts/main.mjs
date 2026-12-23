import { MODULE_ID, SYSTEM_ID, TEMPLATE_ROOT } from "./const.mjs";
import { bindGroupPrompts } from "./party/actions.mjs";
import { closeTray, refreshTray, renderTray, setTrayShown, toggleTrayVisibility } from "./party/tray.mjs";
import { isTrayEnabled, isTrayVisible, registerSettings } from "./settings.mjs";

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

function sceneToolOrder(tools) {
  if (!tools) return 0;
  if (Array.isArray(tools)) return tools.length;
  return Object.keys(tools).length;
}

function addSceneControl(controls) {
  const group = Array.isArray(controls)
    ? controls.find((entry) => entry.name === "token" || entry.name === "tokens")
    : (controls?.tokens ?? controls?.token);
  if (!group) return;
  group.tools = group.tools ?? (Array.isArray(controls) ? [] : {});
  const tool = {
    name: MODULE_ID,
    title: "EET.Control.Toggle",
    icon: "fa-solid fa-users",
    order: sceneToolOrder(group.tools),
    toggle: true,
    active: isTrayVisible(),
    visible: true,
    onChange: (_event, active) => {
      setTrayShown(active);
    }
  };

  if (Array.isArray(group.tools)) {
    const index = group.tools.findIndex((entry) => entry.name === MODULE_ID);
    if (index >= 0) group.tools[index] = tool;
    else group.tools.push(tool);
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
