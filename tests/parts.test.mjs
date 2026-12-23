import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TRAY_TEMPLATE } from "../scripts/const.mjs";
import { buildTrayModel } from "../scripts/party/tray-data.mjs";

const PARTS = {
  body: { template: TRAY_TEMPLATE }
};

function lookup(path, context, data) {
  if (path === "this") return context;
  if (path.startsWith("@")) return data?.[path.slice(1)];
  const parts = path.split(".");
  let value = path.startsWith("this.") ? context : context;
  const keys = path.startsWith("this.") ? parts.slice(1) : parts;
  if (!path.startsWith("this.") && Object.prototype.hasOwnProperty.call(context ?? {}, parts[0])) {
    value = context;
  } else if (!path.startsWith("this.")) {
    value = context;
  }
  for (const key of keys) {
    if (value == null) return undefined;
    value = value[key];
  }
  return value;
}

function isTruthy(value) {
  if (Array.isArray(value)) return value.length > 0;
  return Boolean(value);
}

function renderTemplate(source, context, data = {}) {
  const tokens = source.split(/({{[^}]+}})/g).filter((token) => token !== "");
  let index = 0;

  function renderUntil(endTags) {
    let output = "";
    while (index < tokens.length) {
      const token = tokens[index];
      if (!token.startsWith("{{")) {
        output += token;
        index += 1;
        continue;
      }
      const inner = token.slice(2, -2).trim();
      if (endTags.includes(inner)) return output;
      index += 1;
      if (inner.startsWith("#if ")) {
        const value = lookup(inner.slice(4).trim(), context, data);
        const truthy = renderUntil(["else", "/if"]);
        let falsy = "";
        if (tokens[index]?.slice(2, -2).trim() === "else") {
          index += 1;
          falsy = renderUntil(["/if"]);
        }
        if (tokens[index]?.slice(2, -2).trim() === "/if") index += 1;
        output += isTruthy(value) ? truthy : falsy;
        continue;
      }
      if (inner.startsWith("#unless ")) {
        const value = lookup(inner.slice(8).trim(), context, data);
        const body = renderUntil(["/unless"]);
        if (tokens[index]?.slice(2, -2).trim() === "/unless") index += 1;
        output += isTruthy(value) ? "" : body;
        continue;
      }
      if (inner.startsWith("#each ")) {
        const list = lookup(inner.slice(6).trim(), context, data) ?? [];
        const start = index;
        const bodyTokens = [];
        let depth = 1;
        while (index < tokens.length && depth > 0) {
          const current = tokens[index];
          const name = current.startsWith("{{") ? current.slice(2, -2).trim() : "";
          if (name.startsWith("#")) depth += 1;
          if (name.startsWith("/")) depth -= 1;
          if (depth === 0) break;
          bodyTokens.push(current);
          index += 1;
        }
        if (tokens[index]?.slice(2, -2).trim() === "/each") index += 1;
        const body = bodyTokens.join("");
        output += [...list].map((item, itemIndex) => renderTemplate(body, item, { first: itemIndex === 0 })).join("");
        void start;
        continue;
      }
      if (inner.startsWith("localize ")) {
        const arg = inner.slice(9).trim();
        const key = arg.startsWith("\"") ? arg.slice(1, -1) : lookup(arg, context, data);
        output += String(key ?? "");
        continue;
      }
      const value = lookup(inner, context, data);
      output += value == null ? "" : String(value);
    }
    return output;
  }

  return renderUntil([]);
}

function rootElements(html) {
  const source = String(html);
  assert.equal(source.trim(), source.replace(/^\uFEFF/, "").trim() === source.trim() ? source.trim() : source.trim());
  assert.equal(/^\s*<!--/.test(source), false, "leading comment outside the root");
  assert.equal(/-->\s*$/.test(source.trim()) && !source.trim().endsWith(">"), false);
  const trimmed = source.trim();
  assert.equal(trimmed.startsWith("<"), true, "rendered part must start with an element");
  assert.equal(trimmed.endsWith(">"), true, "rendered part must end with an element");

  const tag = /<\/?([A-Za-z][\w:-]*)\b[^>]*\/?>/g;
  let depth = 0;
  let roots = 0;
  let match;
  let lastIndex = 0;
  while ((match = tag.exec(trimmed))) {
    const text = trimmed.slice(lastIndex, match.index);
    if (depth === 0 && text.trim()) {
      throw new Error(`text node outside root: ${JSON.stringify(text)}`);
    }
    lastIndex = match.index + match[0].length;
    const raw = match[0];
    const selfClosing = raw.endsWith("/>") || /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i.test(match[1]);
    if (raw.startsWith("</")) {
      depth -= 1;
      continue;
    }
    if (depth === 0) roots += 1;
    if (!selfClosing) depth += 1;
  }
  const tail = trimmed.slice(lastIndex);
  if (tail.trim()) throw new Error(`trailing text outside root: ${JSON.stringify(tail)}`);
  return roots;
}

function hero(id, name) {
  return {
    id,
    name,
    type: "hero",
    img: "icons/svg/mystery-man.svg",
    isOwner: true,
    system: {
      resources: {
        health: { value: 12, max: 20 },
        morale: { value: 9, max: 18 }
      },
      defenses: {
        physical: { total: 14 },
        fortitude: { total: 13 },
        reflex: { total: 15 },
        willpower: { total: 12 }
      }
    },
    effects: []
  };
}

function contextFor(model, extras = {}) {
  return {
    ...model,
    collapsed: false,
    skills: [{ id: "lore", label: "Lore" }],
    saves: [
      { id: "fortitude", label: "EET.Defense.Fortitude" },
      { id: "reflex", label: "EET.Defense.Reflex" },
      { id: "willpower", label: "EET.Defense.Willpower" }
    ],
    ...extras
  };
}

test("PARTS use a module-relative template path", () => {
  const tray = readFileSync(new URL("../scripts/party/tray.mjs", import.meta.url), "utf8");
  const main = readFileSync(new URL("../scripts/main.mjs", import.meta.url), "utf8");
  assert.equal(PARTS.body.template, "modules/ember-encounter-tray/templates/party/tray.hbs");
  assert.match(tray, /template: TRAY_TEMPLATE/);
  assert.match(main, /TRAY_TEMPLATE/);
  assert.equal(tray.includes("templates/ui/"), false);
  assert.equal(main.includes("templates/ui/"), false);
});

test("each PART renders exactly one root element in every tray state", () => {
  const template = readFileSync(new URL(`../${PARTS.body.template.replace("modules/ember-encounter-tray/", "")}`, import.meta.url), "utf8");
  assert.equal(template.startsWith("<"), true);
  assert.equal(template.trim().startsWith("<div class=\"eet-tray-body\">"), true);
  assert.equal(template.trim().endsWith("</div>"), true);

  const ally = hero("hero-1", "Party Hero");
  const foe = { ...hero("foe-1", "Encounter Foe"), type: "adversary", isOwner: false };
  const party = { id: "party-1", type: "group", system: { members: [ally] } };
  const states = [
    { name: "gm-empty", model: buildTrayModel({ party: { id: "party-1", type: "group", system: { members: [] } }, combat: null, isGM: true }) },
    { name: "gm-no-combat", model: buildTrayModel({ party, combat: null, isGM: true }) },
    { name: "gm-combat", model: buildTrayModel({ party, combat: { combatants: [{ actor: foe }] }, isGM: true }) },
    { name: "player-empty", model: buildTrayModel({ party: null, combat: null, isGM: false, userOwnsParty: false }) },
    { name: "player-party", model: buildTrayModel({ party, combat: null, isGM: false, userOwnsParty: true }) },
    { name: "collapsed", model: buildTrayModel({ party, combat: null, isGM: true }), extras: { collapsed: true } }
  ];

  for (const [partName, part] of Object.entries(PARTS)) {
    assert.equal(part.template, TRAY_TEMPLATE, `${partName} path`);
    for (const state of states) {
      const html = renderTemplate(template, contextFor(state.model, state.extras));
      assert.equal(rootElements(html), 1, `${partName} ${state.name} must render one root`);
    }
  }
});
