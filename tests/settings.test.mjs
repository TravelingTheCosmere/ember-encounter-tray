import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { isTrayEnabled, isTrayVisible } from "../scripts/settings.mjs";
import { MODULE_ID } from "../scripts/const.mjs";

function installSettings(values) {
  globalThis.game = {
    settings: {
      get: (moduleId, key) => {
        assert.equal(moduleId, MODULE_ID);
        return values[key];
      }
    }
  };
}

test("tray stays off when the world switch is off", () => {
  installSettings({ trayEnabled: true, trayVisible: true });
  assert.equal(isTrayEnabled(), true);
  installSettings({ trayEnabled: false, trayVisible: true });
  assert.equal(isTrayEnabled(), false);
});

test("client visibility defaults on and can hide the tray", () => {
  installSettings({ trayVisible: false });
  assert.equal(isTrayVisible(), false);
  installSettings({});
  assert.equal(isTrayVisible(), true);
});

test("settings register under the encounter tray module id", () => {
  const source = readFileSync(new URL("../scripts/settings.mjs", import.meta.url), "utf8");
  assert.match(source, /game\.settings\.register\(MODULE_ID/);
  assert.match(source, /scope: "world"/);
  assert.match(source, /scope: "client"/);
  assert.equal(source.includes("ember-crucible-toolkit"), false);
});
