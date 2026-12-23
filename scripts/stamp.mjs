import { readFileSync, writeFileSync } from "node:fs";

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:[-+][0-9A-Za-z.-]+)?$/;

export function versionFromTag(tag) {
  const raw = String(tag ?? "").trim();
  const version = raw.startsWith("v") ? raw.slice(1) : raw;
  if (!SEMVER.test(version)) {
    throw new Error(`Tag "${raw}" is not a valid semver version`);
  }
  return version;
}

export function stampManifest(manifestPath, tag) {
  const version = versionFromTag(tag);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.version = version;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return version;
}

if (process.argv[1]?.endsWith("stamp.mjs")) {
  const tag = process.argv[2] || process.env.VERSION || process.env.TAG_NAME;
  const manifestPath = process.argv[3] || new URL("../module.json", import.meta.url).pathname;
  const version = stampManifest(manifestPath, tag);
  console.log(`stamped ${manifestPath} -> ${version}`);
}
