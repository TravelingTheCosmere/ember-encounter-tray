import { partyMembers } from "../crucible/snapshot.mjs";

function controlledTokens() {
  return globalThis.canvas?.tokens?.controlled ?? [];
}

function actorList() {
  const list = globalThis.game?.actors;
  if (!list) return [];
  if (Array.isArray(list)) return list;
  if (Array.isArray(list.contents)) return list.contents;
  if (typeof list[Symbol.iterator] === "function") return [...list];
  return [];
}

function crucibleApi() {
  return globalThis.game?.crucible ?? globalThis.crucible ?? null;
}

function partyFromSetting() {
  try {
    const id = globalThis.game?.settings?.get?.("crucible", "party");
    if (!id) return null;
    return globalThis.game?.actors?.get?.(id) ?? null;
  } catch {
    return null;
  }
}

function worldPartyGroup() {
  const groups = actorList().filter((actor) => actor?.type === "group");
  const named = groups.find((actor) => /^party$/i.test(String(actor.name ?? "").trim()));
  if (named) return named;
  if (groups.length === 1) return groups[0];
  return null;
}

function toolkitPartyActor() {
  const module = globalThis.game?.modules?.get?.("ember-crucible-toolkit");
  if (!module?.active) return null;
  const api = module.api ?? {};
  if (typeof api.resolvePartyActor === "function") {
    try {
      const party = api.resolvePartyActor();
      if (party) return party;
    } catch {
      // Toolkit party lookup stays optional.
    }
  }
  if (api.party) return api.party;
  return null;
}

export function controlledGroupActor() {
  const controlled = controlledTokens();
  if (controlled.length === 1 && controlled[0]?.actor?.type === "group") return controlled[0].actor;
  return null;
}

export function partyTokenControlled() {
  return Boolean(controlledGroupActor());
}

/**
 * Resolve the Ember/Crucible party actor without touching token controls.
 * Order matches the HUD Party panel, then the Crucible party setting and the
 * world's Party group actor.
 */
export function resolvePartyActor() {
  const emberParty = globalThis.ember?.system?.getParty?.();
  if (emberParty) return emberParty;
  const api = crucibleApi();
  const primary = api?.getPrimaryParty?.() ?? api?.party;
  if (primary) return primary;
  const fromSetting = partyFromSetting();
  if (fromSetting) return fromSetting;
  const toolkitParty = toolkitPartyActor();
  if (toolkitParty) return toolkitParty;
  const controlled = controlledGroupActor();
  if (controlled) return controlled;
  return worldPartyGroup();
}

export function userOwnsParty(party) {
  if (!party) return false;
  if (party.isOwner) return true;
  const characterId = globalThis.game?.user?.character?.id;
  return partyMembers(party).some((actor) => actor?.isOwner || actor?.id === characterId);
}

export function trayActors(party) {
  return partyMembers(party).filter((actor) => actor && actor.type !== "group");
}
