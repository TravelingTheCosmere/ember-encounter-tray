import { FLAGS, MODULE_ID } from "../const.mjs";
import { trayActors } from "./party.mjs";

function warn(message) {
  globalThis.ui?.notifications?.warn?.(message);
}

function abilityTotal(ability) {
  if (!ability || typeof ability !== "object") {
    const n = Number(ability);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof ability.value === "number") return ability.value;
  return (Number(ability.start) || 0) + (Number(ability.base) || 0) + (Number(ability.increases) || 0) + (Number(ability.bonus) || 0);
}

const SAVE_ABILITIES = {
  fortitude: ["strength", "wisdom"],
  reflex: ["dexterity", "intellect"],
  willpower: ["toughness", "presence"]
};

export function saveCheckSpec(actor, defense) {
  const entry = actor?.system?.defenses?.[defense] ?? {};
  const dc = Number(entry.total);
  const abilities = globalThis.CONFIG?.CRUCIBLE?.DEFENSES?.[defense]?.abilities ?? SAVE_ABILITIES[defense] ?? [];
  let bonus = 0;
  if (typeof actor?.getAbilityBonus === "function" && abilities.length) {
    try {
      bonus = Number(actor.getAbilityBonus(abilities)) || 0;
    } catch {
      bonus = 0;
    }
  } else if (abilities.length) {
    const total = abilities.reduce((sum, id) => sum + abilityTotal(actor?.system?.abilities?.[id]), 0);
    bonus = Math.round(total / (abilities.length * 2));
  }
  bonus += typeof entry.bonus === "number" ? entry.bonus : 0;
  return {
    bonus,
    dc: Number.isFinite(dc) ? dc : null
  };
}

export function canRunGroupActions(user = globalThis.game?.user) {
  return Boolean(user?.isGM);
}

export async function runGroupRecover(party) {
  if (!canRunGroupActions() || !party) return false;
  const recover = party.system?.recover ?? party.recover;
  if (typeof recover === "function") {
    await recover.call(party.system?.recover ? party.system : party);
    return true;
  }
  for (const actor of trayActors(party)) {
    if (typeof actor.recover === "function") await actor.recover();
    else await actor.useAction?.("recover", { dialog: false });
  }
  return true;
}

export async function runGroupRest(party) {
  if (!canRunGroupActions() || !party) return false;
  const rest = party.system?.rest ?? party.rest;
  if (typeof rest === "function") {
    await rest.call(party.system?.rest ? party.system : party);
    return true;
  }
  for (const actor of trayActors(party)) {
    if (typeof actor.rest === "function") await actor.rest();
    else await actor.useAction?.("rest", { dialog: false });
  }
  return true;
}

export async function requestGroupSkill(party, skill, dc) {
  if (!canRunGroupActions()) return false;
  const actors = trayActors(party);
  const GroupCheck = globalThis.crucible?.api?.dice?.GroupCheck;
  if (GroupCheck && actors.length) {
    const check = new GroupCheck({ dc: Number(dc) || 15, type: skill });
    if (typeof check.requestSubmit === "function") {
      await check.requestSubmit({
        requestedActors: actors,
        skills: { [skill]: { dc: Number(dc) || 15 } },
        name: skill
      });
      return true;
    }
    if (typeof GroupCheck.configure === "function") {
      await GroupCheck.configure({ skillId: skill, dc: Number(dc) || 15, party: true });
      return true;
    }
  }
  await postRollPrompt({ kind: "skill", key: skill, dc, actors });
  return true;
}

export async function requestGroupSave(party, defense, dc) {
  if (!canRunGroupActions()) return false;
  await postRollPrompt({ kind: "save", key: defense, dc, actors: trayActors(party) });
  return true;
}

async function postRollPrompt({ kind, key, dc, actors }) {
  const buttons = actors.map((actor) => (
    `<button type="button" class="eet-roll-request" data-eet-roll="${kind}" data-actor-id="${actor.id}" data-key="${key}" data-dc="${Number(dc) || 15}">${actor.name}</button>`
  )).join(" ");
  await globalThis.ChatMessage?.create?.({
    content: `<div class="eet-group-prompt"><p>${key} DC ${Number(dc) || 15}</p>${buttons}</div>`,
    flags: { [MODULE_ID]: { [FLAGS.groupPrompt]: { kind, key, dc: Number(dc) || 15 } } }
  });
}

export async function rollRequestedCheck(actor, { kind, key, dc }) {
  if (!actor) return false;
  if (!(globalThis.game?.user?.isGM || actor.isOwner)) {
    warn(globalThis.game?.i18n?.localize?.("EET.Tray.NeedOwner") ?? "You cannot roll for that actor.");
    return false;
  }
  if (kind === "skill") {
    await actor.rollSkill?.(key, { dialog: true, chatMessage: true, dc: Number(dc) || 15 });
    return true;
  }
  if (typeof actor.rollDefense === "function") {
    await actor.rollDefense(key, { dialog: true, chatMessage: true, dc: Number(dc) || 15 });
    return true;
  }
  const spec = saveCheckSpec(actor, key);
  const Check = globalThis.crucible?.api?.dice?.StandardCheck;
  if (!Check) return false;
  const check = new Check({
    actorId: actor.id,
    ability: spec.bonus,
    skill: 0,
    type: key,
    dc: Number(dc) || spec.dc || 15
  });
  await check.evaluate?.();
  await check.toMessage?.({ flavor: key });
  return true;
}

export function bindGroupPrompts(root) {
  if (!root?.querySelectorAll) return;
  for (const button of root.querySelectorAll("[data-eet-roll]")) {
    if (button.dataset.bound === "true") continue;
    button.dataset.bound = "true";
    button.addEventListener("click", async () => {
      const actor = globalThis.game?.actors?.get?.(button.dataset.actorId);
      await rollRequestedCheck(actor, {
        kind: button.dataset.eetRoll,
        key: button.dataset.key,
        dc: button.dataset.dc
      });
    });
  }
}

export function targetActor(actor) {
  if (!canRunGroupActions()) return false;
  const token = actor?.getActiveTokens?.()?.[0];
  token?.setTarget?.(true, { releaseOthers: true });
  return Boolean(token);
}

export function pingActor(actor) {
  if (!canRunGroupActions()) return false;
  const token = actor?.getActiveTokens?.()?.[0];
  if (!token?.center) return false;
  globalThis.canvas?.ping?.(token.center);
  return true;
}

export function openActorSheet(actor) {
  if (!canRunGroupActions()) return false;
  actor?.sheet?.render?.(true);
  return Boolean(actor);
}
