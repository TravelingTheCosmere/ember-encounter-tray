import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("package dry-run zip contains every module.json path", () => {
  execFileSync(process.execPath, ["scripts/package.mjs"], { cwd: new URL("..", import.meta.url), stdio: "pipe" });
  const zipPath = new URL("../dist/ember-encounter-tray.zip", import.meta.url);
  assert.equal(existsSync(zipPath), true);
  const listing = execFileSync("python3", ["-c", "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); print('\\n'.join(z.namelist()))", zipPath.pathname], {
    encoding: "utf8"
  });
  const names = new Set(listing.split("\n").filter(Boolean));
  const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));
  const required = [
    "module.json",
    ...manifest.esmodules,
    ...manifest.styles,
    ...manifest.languages.map((entry) => entry.path),
    "templates/party/tray.hbs",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md"
  ];
  for (const path of required) {
    assert.equal(names.has(path), true, `zip missing ${path}`);
  }
});
