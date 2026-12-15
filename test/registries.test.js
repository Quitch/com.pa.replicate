"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("../scripts/lib/commands.js");
const { DEFAULT_MEDIA } = require("../scripts/derive-ai.js");
const { inRepo, resolved } = require("../scripts/lib/specs.js");

const MEDIA = process.env.PA_MEDIA || DEFAULT_MEDIA;
const UNIT_LIST = "/pa/units/unit_list.json";
// Units the labs build has and the public build does not. The list names them: without
// its line nobody can build the unit on the labs build, and a line for a unit the game
// does not have only puts an error in the log.
const LABS_ONLY = ["/pa/units/land/geothermal/geothermal.json"];

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const ours = () => readJson(path.join(REPO, UNIT_LIST.slice(1))).units;
// TITANS loads the pa_ex1 copy of a /pa/ path where there is one.
const installFile = (relative) =>
  [relative.replace(/^pa\//, "pa_ex1/"), relative]
    .map((candidate) => path.join(MEDIA, candidate))
    .find((candidate) => fs.existsSync(candidate));
const isReplicate = (specPath) =>
  /^\/pa\/units\/(addon|commanders\/replicate_)/.test(specPath);

// The names Replicate's icon_atlas script adds to the game's strategic icons:
// ui/mods/pa.mla.unit.replicate/icon_atlas.js in Replicate 0.5.
const REPLICATE_ICONS = [
  "factory_1",
  "replicate_commander_1",
  "r_grug",
  "r_wall",
  "r_umbrella",
  "r_turret_1",
  "r_teleporter",
  "r_radar",
  "r_mine",
  "r_air_defense",
  "r_artillery",
  "r_artillery_big",
];

describe("unit list", () => {
  // Community Mods merges the unit lists of every server mod that is on.
  it("names each unit once", () => {
    const entries = ours();
    assert.equal(new Set(entries).size, entries.length);
  });

  // Replicate's own list names its units. Community Mods names each unit in a mod's
  // list from that mod's own files, so an entry here for a unit of Replicate's would
  // show its path, not its name, on Community Mods' Units tab.
  it("names no unit of Replicate's", () => {
    assert.deepEqual(
      ours().filter((specPath) => isReplicate(specPath) && !inRepo(specPath)),
      []
    );
  });

  // The game has no way to add to a list, so the file is the base game's list with
  // the mod's units added, and a game patch that adds a unit leaves it stale: with
  // the mod on, nobody can build that unit. Needs the game install, so CI skips it.
  it("holds every unit of the installed game, and no unit it lacks", (t) => {
    if (!fs.existsSync(MEDIA)) {
      t.skip("no game install at " + MEDIA);
      return;
    }
    const stock = readJson(installFile(UNIT_LIST.slice(1))).units;
    assert.deepEqual(
      stock.filter((specPath) => !ours().includes(specPath)),
      [],
      "the list lacks units the game has"
    );
    assert.deepEqual(
      ours().filter(
        (specPath) =>
          !isReplicate(specPath) &&
          !stock.includes(specPath) &&
          !LABS_ONLY.includes(specPath)
      ),
      [],
      "the list names units the game does not have"
    );
  });
});

describe("strategic icons", () => {
  // A unit's icon is icon_si_<si_name>.png, and si_name defaults to the name of the
  // unit's file. The mod ships no icons, so each of its units must show one that
  // Replicate adds; a name Replicate does not add shows a blank icon.
  it("are Replicate's for every unit the mod adds", () => {
    for (const specPath of ours().filter(inRepo)) {
      const name =
        resolved(specPath, "si_name") || path.basename(specPath, ".json");
      assert.ok(REPLICATE_ICONS.includes(name), specPath + ": " + name);
    }
  });
});
