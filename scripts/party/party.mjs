import { partyMembers } from "../crucible/snapshot.mjs";

function controlledTokens() {
  return globalThis.canvas?.tokens?.controlled ?? [];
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
 * Order: Ember getParty, Crucible party, controlled group token.
 */
export function resolvePartyActor() {
  const emberParty = globalThis.ember?.system?.getParty?.();
  if (emberParty) return emberParty;
  if (globalThis.crucible?.party) return globalThis.crucible.party;
  return controlledGroupActor();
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
