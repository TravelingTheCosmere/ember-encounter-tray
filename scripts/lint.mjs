import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (["node_modules", "dist", ".git", "tests"].includes(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

JSON.parse(readFileSync(join(root, "module.json"), "utf8"));
JSON.parse(readFileSync(join(root, "lang/en.json"), "utf8"));

const scripts = walk(join(root, "scripts")).filter((file) => file.endsWith(".mjs"));
for (const file of scripts) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    console.error(result.stderr);
    process.exit(result.status ?? 1);
  }
}

console.log(`lint ok: ${scripts.length} modules, manifest, localization`);
