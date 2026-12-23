import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { stampManifest, versionFromTag } from "../scripts/stamp.mjs";

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

test("versionFromTag strips a leading v and rejects empty values", () => {
  assert.equal(versionFromTag("v0.1.1"), "0.1.1");
  assert.equal(versionFromTag("0.1.1"), "0.1.1");
  assert.throws(() => versionFromTag(""));
  assert.throws(() => versionFromTag("v"));
});

test("stamp writes a non-empty semver into standalone module.json and the zip", () => {
  const dir = mkdtempSync(join(tmpdir(), "eet-stamp-"));
  const manifestPath = join(dir, "module.json");
  const original = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));
  writeFileSync(manifestPath, `${JSON.stringify(original, null, 2)}\n`);

  const version = stampManifest(manifestPath, "v0.1.1");
  assert.equal(version, "0.1.1");
  const stamped = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(stamped.version, "0.1.1");
  assert.match(stamped.version, SEMVER);

  execFileSync(process.execPath, ["scripts/stamp.mjs", "v0.1.1"], {
    cwd: new URL("..", import.meta.url),
    stdio: "pipe"
  });
  execFileSync(process.execPath, ["scripts/package.mjs"], {
    cwd: new URL("..", import.meta.url),
    stdio: "pipe"
  });

  const standalone = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));
  assert.equal(standalone.version, "0.1.1");
  assert.match(standalone.version, SEMVER);

  const zipManifest = execFileSync(
    "python3",
    ["-c", "import zipfile,sys; print(zipfile.ZipFile(sys.argv[1]).read('module.json').decode())", new URL("../dist/ember-encounter-tray.zip", import.meta.url).pathname],
    { encoding: "utf8" }
  );
  const zipped = JSON.parse(zipManifest);
  assert.equal(zipped.version, "0.1.1");
  assert.match(zipped.version, SEMVER);

  writeFileSync(new URL("../module.json", import.meta.url), `${JSON.stringify(original, null, 2)}\n`);
});
