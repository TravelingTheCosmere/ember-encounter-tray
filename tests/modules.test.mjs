import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const scriptsRoot = new URL("../scripts/", import.meta.url);

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (entry.endsWith(".mjs")) files.push(path);
  }
  return files;
}

function exportedNames(source) {
  const names = new Set();
  for (const match of source.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z0-9_]+)/g)) {
    names.add(match[1]);
  }
  for (const match of source.matchAll(/export\s*\{([^}]+)\}/g)) {
    for (const part of match[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/).pop();
      if (name) names.add(name);
    }
  }
  return names;
}

function importedNames(source) {
  const imports = [];
  for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*["'](\.[^"']+)["']/g)) {
    const names = match[1].split(",").map((part) => part.trim().split(/\s+as\s+/)[0]).filter(Boolean);
    imports.push({ spec: match[2], names });
  }
  return imports;
}

function installFoundryStubs() {
  class ApplicationV2 {}
  const HandlebarsApplicationMixin = (Base) => class extends Base {};
  globalThis.foundry = {
    applications: {
      api: { ApplicationV2, HandlebarsApplicationMixin },
      handlebars: { loadTemplates() {} }
    },
    utils: { getRoute: (path) => path }
  };
  globalThis.Hooks = {
    once() {},
    on() {},
    callAll() {}
  };
  globalThis.game = {
    system: { id: "crucible" },
    settings: { get: () => undefined, register() {}, set: async () => {} },
    modules: { get: () => ({}) },
    actors: { get: () => null },
    user: { isGM: false, character: null },
    i18n: { localize: (key) => key },
    keybindings: { register() {} },
    combat: null
  };
  globalThis.CONFIG = { statusEffects: [] };
  globalThis.canvas = { tokens: { controlled: [] } };
  globalThis.ui = { notifications: { info() {}, warn() {} }, chat: null, controls: { render() {} } };
}

test("every named import resolves to an export in the target module", () => {
  const files = walk(scriptsRoot.pathname);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const entry of importedNames(source)) {
      const target = new URL(entry.spec, pathToFileURL(file)).pathname;
      const names = exportedNames(readFileSync(target, "utf8"));
      for (const name of entry.names) {
        assert.equal(names.has(name), true, `${file} imports missing export ${name} from ${entry.spec}`);
      }
    }
  }
});

test("main.mjs and every scripts module load with Foundry stubs", async () => {
  installFoundryStubs();
  const files = walk(scriptsRoot.pathname);
  const main = files.find((file) => file.endsWith("/main.mjs"));
  assert.ok(main, "scripts/main.mjs is present");
  await import(pathToFileURL(main).href);
  for (const file of files) {
    await import(pathToFileURL(file).href);
  }
});

test("runtime scripts do not import the HUD toolkit", () => {
  const files = walk(scriptsRoot.pathname);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.equal(/from\s+["']\.\.\/hud\//.test(source), false, `${file} imports HUD code`);
    assert.equal(source.includes("scripts/hud"), false, `${file} references HUD scripts`);
  }
});
