import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canRunGroupActions,
  openActorSheet,
  pingActor,
  requestGroupSave,
  requestGroupSkill,
  runGroupRecover,
  runGroupRest,
  targetActor
} from "../scripts/party/actions.mjs";
import { canUseGmControls, canViewPlayerStrip } from "../scripts/party/tray-data.mjs";
import { MODULE_ID } from "../scripts/const.mjs";
import { readFileSync } from "node:fs";

function partyWithHero() {
  return {
    id: "party-1",
    type: "group",
    system: {
      members: [{ id: "hero-1", name: "Party Hero", type: "hero", isOwner: true }]
    }
  };
}

test("GM controls require a GM user", () => {
  assert.equal(canUseGmControls({ isGM: true }), true);
  assert.equal(canUseGmControls({ isGM: false }), false);
  assert.equal(canRunGroupActions({ isGM: true }), true);
  assert.equal(canRunGroupActions({ isGM: false }), false);
});

test("players may view only their own party strip", () => {
  const party = partyWithHero();
  assert.equal(canViewPlayerStrip({ party, userOwnsParty: true, isGM: false }), true);
  assert.equal(canViewPlayerStrip({ party, userOwnsParty: false, isGM: false }), false);
  assert.equal(canViewPlayerStrip({ party: null, userOwnsParty: true, isGM: false }), false);
  assert.equal(canViewPlayerStrip({ party, userOwnsParty: true, isGM: true }), false);
});

test("group Recover, Rest, skill, and save stay GM-only", async () => {
  globalThis.game = { user: { isGM: false } };
  const party = partyWithHero();
  assert.equal(await runGroupRecover(party), false);
  assert.equal(await runGroupRest(party), false);
  assert.equal(await requestGroupSkill(party, "lore", 12), false);
  assert.equal(await requestGroupSave(party, "reflex", 12), false);
  assert.equal(targetActor(party.system.members[0]), false);
  assert.equal(pingActor(party.system.members[0]), false);
  assert.equal(openActorSheet(party.system.members[0]), false);
});

test("GM Recover and Rest call through the live party actor", async () => {
  let recovered = 0;
  let rested = 0;
  globalThis.game = { user: { isGM: true } };
  const party = {
    ...partyWithHero(),
    recover: async () => { recovered += 1; },
    rest: async () => { rested += 1; }
  };
  assert.equal(await runGroupRecover(party), true);
  assert.equal(await runGroupRest(party), true);
  assert.equal(recovered, 1);
  assert.equal(rested, 1);
});

test("settings, flags, and CSS stay on the encounter tray namespace", () => {
  assert.equal(MODULE_ID, "ember-encounter-tray");
  const settings = readFileSync(new URL("../scripts/settings.mjs", import.meta.url), "utf8");
  const actions = readFileSync(new URL("../scripts/party/actions.mjs", import.meta.url), "utf8");
  const tray = readFileSync(new URL("../scripts/party/tray.mjs", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles/tray.css", import.meta.url), "utf8");
  assert.match(settings, /MODULE_ID/);
  assert.equal(settings.includes("ember-crucible-toolkit"), false);
  assert.match(actions, /flags: \{ \[MODULE_ID\]/);
  assert.equal(tray.includes("from \"../hud/"), false);
  assert.equal(tray.includes("from \"../settings.mjs\""), true);
  assert.match(css, /\.eet-tray/);
  assert.equal(css.includes(".ect-tray"), false);
});
