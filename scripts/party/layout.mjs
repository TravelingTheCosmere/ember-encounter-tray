import { TOOLKIT_ID } from "../const.mjs";

const TOOLKIT_DOCK_HEIGHT = 220;
const TOOLKIT_DOCK_WIDTH = 300;
const TOP = 56;
const RIGHT = 12;
const MARGIN = 16;

function clampScale(scale) {
  const value = Number(scale);
  if (!Number.isFinite(value)) return 1;
  return Math.min(1.5, Math.max(0.75, value));
}

function normalizePlacement(value) {
  const raw = String(value ?? "").trim();
  if (raw === "bottomCenter" || raw === "bottom-center") return "bottomCenter";
  if (raw === "leftEdge" || raw === "left" || raw === "left-edge") return "leftEdge";
  return "bottomLeft";
}

/**
 * Read the toolkit dock from the live DOM or from that module's client settings.
 * Missing toolkit data is ignored so this module never depends on the HUD.
 */
export function readToolkitDock({
  document: doc = globalThis.document,
  game: foundryGame = globalThis.game
} = {}) {
  const dock = doc?.getElementById?.("ect-dock") ?? doc?.querySelector?.(".ect-dock") ?? null;
  const moduleActive = Boolean(foundryGame?.modules?.get?.(TOOLKIT_ID)?.active);
  let placement = "bottomLeft";
  let scale = 1;
  try {
    if (moduleActive) {
      placement = normalizePlacement(foundryGame.settings?.get?.(TOOLKIT_ID, "dockPlacement"));
      scale = clampScale(foundryGame.settings?.get?.(TOOLKIT_ID, "dockScale") ?? 1);
    }
  } catch {
    // Toolkit settings stay optional.
  }

  if (dock && dock.hidden !== true) {
    const rect = typeof dock.getBoundingClientRect === "function" ? dock.getBoundingClientRect() : null;
    const dataPlacement = dock.dataset?.placement;
    if (dataPlacement) placement = normalizePlacement(dataPlacement);
    else if (dock.classList?.contains?.("ect-left")) placement = "leftEdge";
    else if (dock.classList?.contains?.("ect-bottom-center")) placement = "bottomCenter";
    const cssScale = Number.parseFloat(dock.style?.getPropertyValue?.("--ect-dock-scale") || dock.style?.getPropertyValue?.("--ect-scale") || "");
    if (Number.isFinite(cssScale) && cssScale > 0) scale = clampScale(cssScale);
    return {
      present: true,
      placement,
      scale,
      box: rect && rect.width ? { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height } : null
    };
  }

  if (moduleActive) return { present: true, placement, scale, box: null };
  return { present: false, placement: "bottomLeft", scale: 1, box: null };
}

/**
 * Keep the tray on the right and clear of the toolkit dock at every placement and scale.
 */
export function trayAvoidsDock({
  placement = "bottomLeft",
  scale = 1,
  viewportHeight = 800,
  viewportWidth = 1280,
  dockBox = null,
  dockPresent = true
} = {}) {
  const safeScale = clampScale(scale);
  const mode = normalizePlacement(placement);
  const height = Number(viewportHeight) || 800;
  const width = Number(viewportWidth) || 1280;

  if (!dockPresent && !dockBox) {
    return {
      top: TOP,
      right: RIGHT,
      maxHeight: Math.max(160, height - TOP - MARGIN),
      leftReserve: 0
    };
  }

  if (dockBox && Number.isFinite(dockBox.top) && Number.isFinite(dockBox.height)) {
    const leftEdge = mode === "leftEdge" || (dockBox.left <= 24 && dockBox.height > dockBox.width);
    if (leftEdge) {
      return {
        top: TOP,
        right: RIGHT,
        maxHeight: Math.max(160, height - TOP - MARGIN),
        leftReserve: Math.ceil(dockBox.right + MARGIN)
      };
    }
    const reserved = Math.max(0, height - dockBox.top) + MARGIN;
    return {
      top: TOP,
      right: RIGHT,
      maxHeight: Math.max(160, height - reserved - TOP),
      leftReserve: 0
    };
  }

  const dockHeight = Math.round(TOOLKIT_DOCK_HEIGHT * safeScale);
  if (mode === "leftEdge") {
    return {
      top: TOP,
      right: RIGHT,
      maxHeight: Math.max(160, height - TOP - MARGIN),
      leftReserve: Math.round(TOOLKIT_DOCK_WIDTH * safeScale)
    };
  }
  return {
    top: TOP,
    right: RIGHT,
    maxHeight: Math.max(160, height - dockHeight - 72),
    leftReserve: 0,
    viewportWidth: width
  };
}

export function trayLayoutFromEnvironment(env = {}) {
  const dock = readToolkitDock(env);
  return trayAvoidsDock({
    placement: dock.placement,
    scale: dock.scale,
    viewportHeight: env.viewportHeight ?? globalThis.window?.innerHeight ?? 800,
    viewportWidth: env.viewportWidth ?? globalThis.window?.innerWidth ?? 1280,
    dockBox: dock.box,
    dockPresent: dock.present
  });
}
