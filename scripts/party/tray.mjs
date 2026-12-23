import { TRAY_TEMPLATE } from "../const.mjs";
import { liveSkillChoices } from "../crucible/snapshot.mjs";
import { isTrayEnabled, isTrayVisible, setTrayVisible } from "../settings.mjs";
import {
  openActorSheet,
  pingActor,
  requestGroupSave,
  requestGroupSkill,
  runGroupRecover,
  runGroupRest,
  targetActor
} from "./actions.mjs";
import { trayLayoutFromEnvironment } from "./layout.mjs";
import { resolvePartyActor, userOwnsParty } from "./party.mjs";
import { buildTrayModel, resolveActiveCombat } from "./tray-data.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class EncounterTray extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "eet-tray",
    classes: ["eet-tray"],
    tag: "aside",
    window: { frame: false, positioned: false },
    actions: {
      toggleTray: EncounterTray.#onToggle,
      targetActor: EncounterTray.#onTarget,
      pingActor: EncounterTray.#onPing,
      openActor: EncounterTray.#onSheet,
      groupRecover: EncounterTray.#onRecover,
      groupRest: EncounterTray.#onRest,
      groupSkill: EncounterTray.#onSkill,
      groupSave: EncounterTray.#onSave
    }
  };

  static PARTS = {
    body: { template: TRAY_TEMPLATE }
  };

  collapsed = false;

  async _prepareContext() {
    const party = resolvePartyActor();
    const skills = liveSkillChoices(party);
    const model = buildTrayModel({
      party,
      combat: resolveActiveCombat(game),
      isGM: Boolean(game.user?.isGM),
      userOwnsParty: userOwnsParty(party)
    });
    return {
      ...model,
      collapsed: this.collapsed,
      skills,
      defaultSkill: skills[0]?.id ?? "",
      saves: [
        { id: "fortitude", label: "EET.Defense.Fortitude" },
        { id: "reflex", label: "EET.Defense.Reflex" },
        { id: "willpower", label: "EET.Defense.Willpower" }
      ]
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const host = document.getElementById("interface") ?? document.body;
    if (host && this.element.parentElement !== host) host.append(this.element);
    const box = trayLayoutFromEnvironment();
    this.element.style.top = `${box.top}px`;
    this.element.style.right = `${box.right}px`;
    this.element.style.maxHeight = `${box.maxHeight}px`;
    this.element.style.left = box.leftReserve ? `${box.leftReserve}px` : "";
    this.element.hidden = !isTrayVisible();
    this.element.classList.toggle("is-collapsed", Boolean(context.collapsed));
    this.element.classList.toggle("is-readonly", Boolean(context.readOnly));
    this.element.classList.toggle("is-empty", Boolean(context.empty));
    this.element.dataset.visible = isTrayVisible() ? "true" : "false";
  }

  static #onToggle() {
    this.collapsed = !this.collapsed;
    this.render();
  }

  static #onTarget(_event, target) {
    if (!game.user?.isGM) return;
    targetActor(game.actors.get(target.dataset.actorId));
  }

  static #onPing(_event, target) {
    if (!game.user?.isGM) return;
    pingActor(game.actors.get(target.dataset.actorId));
  }

  static #onSheet(_event, target) {
    if (!game.user?.isGM) return;
    openActorSheet(game.actors.get(target.dataset.actorId));
  }

  static async #onRecover() {
    if (!game.user?.isGM) return;
    await runGroupRecover(resolvePartyActor());
    this.render();
  }

  static async #onRest() {
    if (!game.user?.isGM) return;
    await runGroupRest(resolvePartyActor());
  }

  static async #onSkill() {
    if (!game.user?.isGM) return;
    const skill = this.element.querySelector("[name=traySkill]")?.value;
    const dc = this.element.querySelector("[name=trayDc]")?.value || 15;
    if (!skill) return;
    await requestGroupSkill(resolvePartyActor(), skill, dc);
  }

  static async #onSave() {
    if (!game.user?.isGM) return;
    const defense = this.element.querySelector("[name=traySave]")?.value || "reflex";
    const dc = this.element.querySelector("[name=trayDc]")?.value || 15;
    await requestGroupSave(resolvePartyActor(), defense, dc);
  }
}

let tray = null;

export function getTray() {
  return tray;
}

export async function renderTray() {
  if (!isTrayEnabled()) return closeTray();
  if (!tray) tray = new EncounterTray();
  await tray.render({ force: true });
  return tray;
}

export async function closeTray() {
  if (!tray) return;
  await tray.close();
  tray = null;
}

export async function refreshTray() {
  if (!tray) return;
  if (tray.element && !tray.element.isConnected) {
    const host = document.getElementById("interface") ?? document.body;
    host?.append(tray.element);
  }
  await tray.render();
}

export async function setTrayShown(visible) {
  const next = Boolean(visible);
  await setTrayVisible(next);
  if (!isTrayEnabled()) return next;
  if (next) await renderTray();
  else await refreshTray();
  globalThis.ui?.controls?.render?.();
  return next;
}

export async function toggleTrayVisibility() {
  return setTrayShown(!isTrayVisible());
}

export function trayShouldStayMounted() {
  return true;
}
