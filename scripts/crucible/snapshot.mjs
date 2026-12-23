import { DEFAULT_ACTOR_IMG } from "../const.mjs";

export { DEFAULT_ACTOR_IMG };

const MISSING_ART = /(^|\/)(unnamed-hero-token\.png|mystery-man\.svg)(\?.*)?$/i;

function asArray(items) {
  if (!items) return [];
  if (Array.isArray(items)) return items;
  if (Array.isArray(items.contents)) return items.contents;
  if (items instanceof Map) return [...items.values()];
  if (typeof items[Symbol.iterator] === "function") return [...items];
  if (typeof items === "object") return Object.values(items);
  return [];
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function resourcePool(resource, fallbackMax = 0) {
  const value = num(resource?.value);
  const max = resource?.max == null ? Math.max(fallbackMax, value) : num(resource.max, fallbackMax);
  return { value, max };
}

export function safePool(pool) {
  const value = Number(pool?.value);
  const max = Number(pool?.max);
  const safeValue = Number.isFinite(value) ? value : 0;
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const pct = safeMax ? Math.max(0, Math.min(100, Math.round((safeValue / safeMax) * 100))) : 0;
  return { value: safeValue, max: safeMax, pct };
}

export function actorImageSources(actor) {
  const sources = [
    actor?.img,
    actor?.prototypeToken?.texture?.src,
    DEFAULT_ACTOR_IMG
  ].filter((src) => typeof src === "string" && src.trim() && !MISSING_ART.test(src));
  if (!sources.includes(DEFAULT_ACTOR_IMG)) sources.push(DEFAULT_ACTOR_IMG);
  return [...new Set(sources)];
}

function conditionsOf(actor) {
  const statuses = actor?.statuses ?? actor?.system?.status;
  const effects = asArray(actor?.effects);
  const seen = new Set();
  const rows = [];
  const remember = (keys) => {
    const normalized = keys.filter(Boolean).map((key) => String(key).trim().toLowerCase());
    if (!normalized.length || normalized.some((key) => seen.has(key))) return false;
    for (const key of normalized) seen.add(key);
    return true;
  };

  for (const effect of effects) {
    if (!effect || effect.disabled) continue;
    const effectStatuses = asArray(effect.statuses).map(String);
    if (!effectStatuses.length && !effect.flags?.crucible) continue;
    const row = {
      id: effectStatuses[0] ?? effect.id ?? effect._id ?? effect.name,
      effectId: effect.id ?? effect._id ?? "",
      name: effect.name ?? effectStatuses[0] ?? "Effect",
      img: effect.img ?? ""
    };
    if (remember([row.id, row.name, ...effectStatuses])) rows.push(row);
  }

  for (const id of asArray(statuses)) {
    const key = String(id);
    if (remember([key])) rows.push({ id: key, name: key, img: "" });
  }
  return rows;
}

/**
 * Read live Health, Morale, defenses, and conditions from a Crucible actor.
 * Values come from the actor document; missing pools stay at zero.
 */
export function snapshotActor(actor) {
  if (!actor || typeof actor !== "object") {
    throw new Error("snapshotActor requires an actor object");
  }
  const system = actor.system ?? {};
  const resources = system.resources ?? {};
  const health = resourcePool(resources.health);
  const morale = resourcePool(resources.morale);
  const physicalParts = ["armor", "dodge", "parry", "block"]
    .map((key) => system.defenses?.[key]?.total)
    .filter((value) => value != null);
  const defenses = {
    fortitude: system.defenses?.fortitude?.total ?? null,
    reflex: system.defenses?.reflex?.total ?? null,
    willpower: system.defenses?.willpower?.total ?? null,
    physical: system.defenses?.physical?.total
      ?? (physicalParts.length ? physicalParts.reduce((sum, value) => sum + num(value), 0) : system.defenses?.dodge?.total ?? null)
  };
  return {
    id: actor.id ?? actor._id ?? "",
    name: actor.name ?? "Actor",
    type: actor.type ?? "",
    img: actorImageSources(actor)[0] || DEFAULT_ACTOR_IMG,
    resources: {
      health,
      morale
    },
    defenses: {
      fortitude: defenses.fortitude == null ? "—" : num(defenses.fortitude),
      reflex: defenses.reflex == null ? "—" : num(defenses.reflex),
      willpower: defenses.willpower == null ? "—" : num(defenses.willpower),
      physical: defenses.physical == null ? "—" : num(defenses.physical)
    },
    conditions: conditionsOf(actor)
  };
}

function collectionValues(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (Array.isArray(value.contents)) return value.contents;
  if (value instanceof Set) return [...value];
  if (value instanceof Map) return [...value.values()];
  if (typeof value.values === "function" && typeof value.get === "function") {
    try {
      return [...value.values()];
    } catch {
      // Fall through to other shapes.
    }
  }
  if (typeof value[Symbol.iterator] === "function" && typeof value !== "string") {
    const items = [...value];
    if (items.length && Array.isArray(items[0]) && items[0].length === 2 && items[0][1] && typeof items[0][1] === "object") {
      return items.map((pair) => pair[1]);
    }
    return items;
  }
  if (typeof value === "object") return Object.values(value);
  return [];
}

function actorFromRef(ref) {
  if (!ref) return null;
  if (typeof ref === "object") {
    if (ref.documentName === "Actor" || ref.type || ref.system || ref.name) return ref;
    return actorFromRef(ref.actor ?? ref.actorId ?? ref.id ?? ref._id ?? ref.uuid);
  }
  const key = String(ref);
  const byId = globalThis.game?.actors?.get?.(key);
  if (byId) return byId;
  const fromUuid = globalThis.fromUuidSync ?? globalThis.foundry?.utils?.fromUuidSync;
  if (typeof fromUuid === "function") {
    try {
      const doc = fromUuid(key);
      if (doc?.documentName === "Actor" || doc?.type) return doc;
    } catch {
      // Ignore unresolved UUIDs.
    }
  }
  if (key.includes(".")) {
    const id = key.split(".").pop();
    return globalThis.game?.actors?.get?.(id) ?? null;
  }
  return null;
}

function resolveMemberActor(entry) {
  if (!entry) return null;
  if (typeof entry === "string") return actorFromRef(entry);
  if (entry.documentName === "Actor" || ((entry.type === "hero" || entry.type === "adversary") && (entry.id || entry._id))) {
    return entry;
  }
  return actorFromRef(entry.actor) ?? actorFromRef(entry.actorId ?? entry.id ?? entry._id ?? entry.uuid ?? entry);
}

function toolkitPartySources(party) {
  const flags = party?.flags?.["ember-crucible-toolkit"] ?? party?.flags?.emberCrucibleToolkit;
  if (!flags || typeof flags !== "object") return [];
  return [flags.partyMembers, flags.members, flags.party?.members, flags.party?.actors];
}

/**
 * Normalize a Crucible group/party actor into live member actors.
 * Crucible stores membership on system.members as { actorId, quantity } and
 * prepares system.actors / system.members.actors as the live Actor set.
 */
export function partyMembers(party) {
  if (!party || typeof party !== "object") return [];
  const seen = new Set();
  const members = [];
  const crucibleApi = globalThis.game?.crucible ?? globalThis.crucible;
  const primary = crucibleApi?.getPrimaryParty?.() ?? crucibleApi?.party ?? null;
  const sources = [
    party.system?.actors,
    party.system?.members?.actors,
    party.actors,
    party.system?.members,
    party.members,
    primary && (primary === party || primary.id === party.id) ? crucibleApi?.getPrimaryPartyMembers?.() : null,
    ...toolkitPartySources(party)
  ];
  for (const source of sources) {
    for (const entry of collectionValues(source)) {
      const actor = resolveMemberActor(entry);
      const id = actor?.id ?? actor?._id;
      if (!actor || !id || seen.has(id)) continue;
      seen.add(id);
      members.push(actor);
    }
    if (members.length) break;
  }
  return members;
}

function skillLabel(id, spec) {
  if (typeof spec === "string" && spec) return spec;
  if (spec && typeof spec === "object") {
    return spec.label ?? spec.name ?? spec.id ?? id;
  }
  return id;
}

/**
 * Collect skill ids from Crucible config and from the live party actors.
 */
export function liveSkillChoices(party) {
  const seen = new Set();
  const rows = [];
  const add = (id, label) => {
    const key = String(id ?? "").trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    rows.push({ id: key, label: label || key });
  };

  const config = globalThis.CONFIG?.CRUCIBLE?.SKILLS
    ?? globalThis.CONFIG?.CRUCIBLE?.skills
    ?? globalThis.CONFIG?.CRUCIBLE?.PROFICIENCIES;
  if (config && typeof config === "object") {
    for (const [id, spec] of Object.entries(config)) add(spec?.id ?? id, skillLabel(id, spec));
  }

  for (const actor of partyMembers(party)) {
    const skills = actor?.skills ?? actor?.system?.skills ?? actor?.system?.training;
    if (!skills || typeof skills !== "object") continue;
    const entries = skills instanceof Map ? [...skills.entries()] : Object.entries(skills);
    for (const [id, spec] of entries) add(spec?.id ?? id, skillLabel(id, spec));
  }

  return rows;
}
