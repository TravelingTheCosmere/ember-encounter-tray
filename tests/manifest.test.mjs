import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));
const lang = JSON.parse(readFileSync(new URL("../lang/en.json", import.meta.url), "utf8"));
const license = readFileSync(new URL("../LICENSE", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

test("module.json has the required Foundry v14 identity", () => {
  assert.equal(manifest.id, "ember-encounter-tray");
  assert.equal(manifest.title, "Ember Encounter Tray");
  assert.equal(manifest.version, "0.1.2");
  assert.equal(manifest.compatibility.minimum, "14.371");
  assert.equal(manifest.compatibility.verified, "14");
  assert.equal(manifest.relationships.systems[0].id, "crucible");
  assert.equal(manifest.relationships.systems[0].compatibility.minimum, "0.12.0");
  assert.equal(
    manifest.manifest,
    "https://github.com/TravelingTheCosmere/ember-encounter-tray/releases/latest/download/module.json"
  );
  assert.equal(
    manifest.download,
    "https://github.com/TravelingTheCosmere/ember-encounter-tray/releases/latest/download/ember-encounter-tray.zip"
  );
});

test("module.json credits Greywolf Games", () => {
  assert.equal(manifest.authors.length, 1);
  assert.equal(manifest.authors[0].name, "Greywolf Games");
  assert.equal(manifest.authors[0].url, "https://greywolfgames.net");
});

test("LICENSE, README, and credits name Greywolf Games", () => {
  assert.match(license, /Copyright \(c\) 2026 Greywolf Games/);
  assert.match(readme, /Greywolf Games/);
  assert.match(readme, /https:\/\/greywolfgames.net/);
  assert.match(readme, /## Install/);
  assert.equal(/Steve|stevenaherron/i.test(`${license}\n${readme}`), false);
});

test("lang/en.json covers tray settings, controls, and actions", () => {
  assert.equal(typeof lang.EET.Setting.Tray.Name, "string");
  assert.equal(typeof lang.EET.Control.Toggle, "string");
  assert.equal(typeof lang.EET.Keybinding.Toggle.Name, "string");
  assert.equal(typeof lang.EET.Tray.Title, "string");
  assert.equal(typeof lang.EET.Party.GroupRecover, "string");
  assert.equal(
    lang.EET.Tray.EmptyGM,
    "No party members or encounter yet: add heroes to the Party actor or create an encounter"
  );
  assert.equal(typeof lang.EET.Tray.EmptyPlayer, "string");
});

test("player-facing files stay generic", () => {
  const files = [
    "../README.md",
    "../lang/en.json",
    "../templates/party/tray.hbs"
  ];
  for (const file of files) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal(/Vesper|Kaelen/.test(text), false, `${file} contains a personal character name`);
  }
});
