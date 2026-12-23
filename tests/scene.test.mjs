import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("scene control, keybinding, and Group Move hooks are registered", () => {
  const source = readFileSync(new URL("../scripts/main.mjs", import.meta.url), "utf8");
  assert.match(source, /getSceneControlButtons/);
  assert.match(source, /toggle: true/);
  assert.match(source, /order: sceneToolOrder/);
  assert.match(source, /game\.keybindings\.register\(MODULE_ID, "toggleTray"/);
  assert.match(source, /canvasTearDown/);
  assert.match(source, /Group Move and Vistas/);
});

test("tray stays mounted on the interface host", () => {
  const source = readFileSync(new URL("../scripts/party/tray.mjs", import.meta.url), "utf8");
  assert.match(source, /getElementById\("interface"\)/);
  assert.match(source, /this\.element\.hidden = !isTrayVisible\(\)/);
  assert.match(source, /export function trayShouldStayMounted\(\) \{\n  return true;\n\}/);
});

test("empty tray template shows the empty-state message", () => {
  const template = readFileSync(new URL("../templates/party/tray.hbs", import.meta.url), "utf8");
  assert.match(template, /\{\{#if empty\}\}/);
  assert.match(template, /localize emptyKey/);
});
