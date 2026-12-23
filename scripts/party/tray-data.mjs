import { DEFAULT_ACTOR_IMG, actorImageSources, partyMembers, safePool, snapshotActor } from "../crucible/snapshot.mjs";
import { trayAvoidsDock } from "./layout.mjs";

export { trayAvoidsDock };

function combatantsOf(combat) {
  const list = combat?.combatants;
  if (!list) return [];
  if (Array.isArray(list)) return list;
  if (Array.isArray(list.contents)) return list.contents;
  if (typeof list[Symbol.iterator] === "function") return [...list];
  return [];
}

function collectionValues(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection.contents)) return collection.contents;
  if (typeof collection[Symbol.iterator] === "function") return [...collection];
  return [];
}

export function resolveActiveCombat(foundryGame = globalThis.game) {
  if (foundryGame?.combat) return foundryGame.combat;
  const combats = foundryGame?.combats;
  if (combats?.active) return combats.active;
  const viewed = collectionValues(combats).find((combat) => combat?.started || combat?.active);
  return viewed ?? collectionValues(combats)[0] ?? null;
}

export function actorFromCombatant(combatant, actors = globalThis.game?.actors) {
  if (combatant?.actor && combatant.actor.type !== "group") return combatant.actor;
  const actorId = combatant?.actorId ?? combatant?.actor?.id ?? combatant?.actor?._id;
  if (actorId && typeof actors?.get === "function") {
    const actor = actors.get(actorId);
    if (actor) return actor;
  }
  return combatant?.actor ?? null;
}

function rowFor(actor, { source, isGM }) {
  if (!actor || actor.type === "group") return null;
  const snapshot = snapshotActor(actor);
  return {
    id: actor.id ?? actor._id ?? "",
    name: actor.name ?? "Actor",
    img: actorImageSources(actor)[0] || DEFAULT_ACTOR_IMG,
    imgFallback: DEFAULT_ACTOR_IMG,
    type: actor.type ?? "",
    source,
    health: safePool(snapshot.resources.health),
    morale: safePool(snapshot.resources.morale),
    defense: snapshot.defenses.physical,
    saves: {
      fortitude: snapshot.defenses.fortitude,
      reflex: snapshot.defenses.reflex,
      willpower: snapshot.defenses.willpower
    },
    conditions: snapshot.conditions ?? [],
    canControl: Boolean(isGM),
    owned: Boolean(actor.isOwner)
  };
}

export function buildTrayModel({
  party = null,
  combat = null,
  isGM = false,
  userOwnsParty = false
} = {}) {
  const members = partyMembers(party).filter((actor) => actor && actor.type !== "group");
  const rows = [];
  const seen = new Set();

  if (isGM) {
    for (const actor of members) {
      const row = rowFor(actor, { source: "party", isGM });
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      rows.push(row);
    }
    for (const combatant of combatantsOf(combat)) {
      const actor = actorFromCombatant(combatant);
      const row = rowFor(actor, { source: "combat", isGM });
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      rows.push(row);
    }
    return {
      visible: true,
      empty: rows.length === 0,
      emptyKey: "EET.Tray.EmptyGM",
      readOnly: false,
      gm: true,
      rows
    };
  }

  if (party && userOwnsParty) {
    for (const actor of members) {
      const row = rowFor(actor, { source: "party", isGM: false });
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      rows.push({ ...row, canControl: false });
    }
  }
  return {
    visible: true,
    empty: rows.length === 0,
    emptyKey: "EET.Tray.EmptyPlayer",
    readOnly: true,
    gm: false,
    rows
  };
}

export function canUseGmControls(user = globalThis.game?.user) {
  return Boolean(user?.isGM);
}

export function canViewPlayerStrip({ party = null, userOwnsParty = false, isGM = false } = {}) {
  if (isGM) return false;
  return Boolean(party && userOwnsParty);
}
