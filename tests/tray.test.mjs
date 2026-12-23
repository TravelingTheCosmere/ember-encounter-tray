import assert from "node:assert/strict";
import { test } from "node:test";
import { actorFromCombatant, buildTrayModel, resolveActiveCombat, trayAvoidsDock } from "../scripts/party/tray-data.mjs";
import { liveSkillChoices, partyMembers } from "../scripts/crucible/snapshot.mjs";
import { resolvePartyActor, partyTokenControlled } from "../scripts/party/party.mjs";

function hero(id, name, health, morale) {
  return {
    id,
    name,
    type: "hero",
    img: "",
    isOwner: true,
    system: {
      resources: {
        health: { value: health, max: 20 },
        morale: { value: morale, max: 18 }
      },
      defenses: {
        physical: { total: 14 },
        fortitude: { total: 13 },
        reflex: { total: 15 },
        willpower: { total: 12 }
      }
    },
    effects: [{ name: "Guarded", statuses: ["guarded"] }]
  };
}

test("GM tray lists party heroes and encounter combatants once", () => {
  const ally = hero("hero-1", "Party Hero", 12, 9);
  const foe = { ...hero("foe-1", "Encounter Foe", 8, 6), type: "adversary", isOwner: false };
  const model = buildTrayModel({
    party: { id: "party-1", type: "group", system: { members: [ally] } },
    combat: { combatants: [{ actor: ally }, { actor: foe }] },
    isGM: true
  });
  assert.equal(model.gm, true);
  assert.equal(model.readOnly, false);
  assert.deepEqual(model.rows.map((row) => row.id), ["hero-1", "foe-1"]);
  assert.equal(model.rows[0].health.value, 12);
  assert.equal(model.rows[0].morale.max, 18);
  assert.equal(model.rows[0].defense, 14);
  assert.equal(model.rows[0].saves.reflex, 15);
  assert.equal(model.rows[0].conditions[0].name, "Guarded");
  assert.equal(model.rows[0].img, "icons/svg/mystery-man.svg");
  assert.equal(model.rows[0].canControl, true);
});

test("players see a read-only strip for their own party only", () => {
  const ally = hero("hero-1", "Party Hero", 12, 9);
  const hidden = buildTrayModel({ party: null, isGM: false, userOwnsParty: false });
  assert.equal(hidden.visible, true);
  assert.equal(hidden.empty, true);
  assert.equal(hidden.rows.length, 0);
  assert.equal(hidden.emptyKey, "EET.Tray.EmptyPlayer");
  const model = buildTrayModel({
    party: { id: "party-1", type: "group", system: { members: [ally] } },
    combat: { combatants: [{ actor: { ...hero("foe-1", "Encounter Foe", 8, 6), type: "adversary" } }] },
    isGM: false,
    userOwnsParty: true
  });
  assert.equal(model.readOnly, true);
  assert.equal(model.rows.length, 1);
  assert.equal(model.rows[0].canControl, false);
});

test("empty GM tray stays visible with the empty-state message", () => {
  const model = buildTrayModel({
    party: { id: "party-1", name: "Party", type: "group", system: { members: [], actors: new Set() } },
    combat: null,
    isGM: true
  });
  assert.equal(model.visible, true);
  assert.equal(model.empty, true);
  assert.equal(model.gm, true);
  assert.equal(model.rows.length, 0);
  assert.equal(model.emptyKey, "EET.Tray.EmptyGM");
});

test("tray placement stays clear of the dock at each placement and scale", () => {
  const left = trayAvoidsDock({ placement: "leftEdge", scale: 1.5, viewportHeight: 800 });
  const bottom = trayAvoidsDock({ placement: "bottomCenter", scale: 1.5, viewportHeight: 800 });
  assert.equal(left.right, 12);
  assert.equal(left.leftReserve > 300, true);
  assert.equal(bottom.maxHeight < 800 - 220, true);
});

test("live dock boxes keep the tray clear at measured scale", () => {
  const bottom = trayAvoidsDock({
    placement: "bottomLeft",
    scale: 1.5,
    viewportHeight: 800,
    dockPresent: true,
    dockBox: { top: 470, right: 640, bottom: 790, left: 8, width: 632, height: 320 }
  });
  assert.equal(bottom.maxHeight < 470 - 56, true);
  const left = trayAvoidsDock({
    placement: "leftEdge",
    scale: 1.5,
    viewportHeight: 800,
    dockPresent: true,
    dockBox: { top: 56, right: 430, bottom: 760, left: 10, width: 420, height: 704 }
  });
  assert.equal(left.leftReserve >= 430, true);
});

test("skill choices come from live config and party actors", () => {
  globalThis.CONFIG = { CRUCIBLE: { SKILLS: { lore: { id: "lore", label: "Lore" } } } };
  const choices = liveSkillChoices({
    type: "group",
    system: {
      members: [{
        id: "hero-1",
        type: "hero",
        system: { skills: { survival: { id: "survival", label: "Survival" } } }
      }]
    }
  });
  assert.deepEqual(choices.map((row) => row.id).sort(), ["lore", "survival"]);
  delete globalThis.CONFIG;
});

test("party resolution keeps a controlled group token", () => {
  globalThis.ember = undefined;
  globalThis.crucible = {};
  globalThis.game = { actors: { get: () => null }, settings: { get: () => null }, crucible: null, modules: { get: () => null } };
  globalThis.canvas = {
    tokens: {
      controlled: [{ actor: { id: "party-1", type: "group", name: "Party" } }]
    }
  };
  assert.equal(partyTokenControlled(), true);
  assert.equal(resolvePartyActor()?.id, "party-1");
  globalThis.canvas = { tokens: { controlled: [] } };
});

test("party membership reads Crucible system.members actorIds and system.actors", () => {
  const ally = hero("hero-1", "Party Hero", 12, 9);
  globalThis.game = {
    actors: {
      get: (id) => (id === "hero-1" ? ally : null)
    }
  };
  const fromMembers = partyMembers({
    id: "party-1",
    type: "group",
    system: { members: [{ actorId: "hero-1", quantity: 1 }] }
  });
  assert.equal(fromMembers[0].id, "hero-1");
  const fromActors = partyMembers({
    id: "party-1",
    type: "group",
    system: { members: [], actors: new Set([ally]) }
  });
  assert.equal(fromActors[0].id, "hero-1");
});

test("GM tray lists combatants by actorId when the canvas scene is missing", () => {
  const foe = { ...hero("foe-1", "Encounter Foe", 8, 6), type: "adversary", isOwner: false };
  globalThis.game = {
    actors: { get: (id) => (id === "foe-1" ? foe : null) },
    combat: null,
    combats: { active: { combatants: [{ actorId: "foe-1", actor: null }] } }
  };
  const combat = resolveActiveCombat(globalThis.game);
  const model = buildTrayModel({ party: null, combat, isGM: true });
  assert.equal(model.rows.length, 1);
  assert.equal(model.rows[0].id, "foe-1");
  assert.equal(actorFromCombatant({ actorId: "foe-1" }, globalThis.game.actors)?.id, "foe-1");
});

test("world Party group actor is used when Crucible party is unset", () => {
  const party = { id: "party-1", name: "Party", type: "group", system: { members: [] } };
  globalThis.ember = undefined;
  globalThis.crucible = {};
  globalThis.canvas = { tokens: { controlled: [] } };
  globalThis.game = {
    crucible: {},
    settings: { get: () => null },
    modules: { get: () => null },
    actors: {
      get: (id) => (id === "party-1" ? party : null),
      contents: [party],
      [Symbol.iterator]: function* iterator() { yield party; }
    }
  };
  assert.equal(resolvePartyActor()?.id, "party-1");
});
