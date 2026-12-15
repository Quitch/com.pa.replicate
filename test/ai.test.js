"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("../scripts/lib/commands.js");
const {
  DEFAULT_MEDIA,
  SOURCE_BUILD,
  deriveAll,
} = require("../scripts/derive-ai.js");
const { matches } = require("../scripts/lib/unit-types.js");

const AI = path.join(REPO, "pa", "ai");
const COMMANDER =
  "/pa/units/commanders/replicate_commander_1/replicate_commander_1.json";
const COMBAT_GRUG = "/pa/units/addon/r_grug_combat/r_grug_combat.json";
const FACTORY = "/pa/units/addon/factory_1_ai/factory_1_ai.json";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const spec = (specPath) => readJson(path.join(REPO, specPath.slice(1)));
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(path.join(dir, entry.name))
        : [path.join(dir, entry.name)]
    );

const files = walk(AI).map((file) => ({
  name: path.relative(AI, file).replace(/\\/g, "/"),
  data: readJson(file),
}));
const entries = files.flatMap((file) =>
  (file.data.build_list || []).map((entry) => ({ file: file.name, entry }))
);
const conditions = entries.flatMap(({ entry }) =>
  (entry.build_conditions || [])
    .flat()
    .map((condition) => ({ name: entry.name, condition }))
);
const unitMap = files.find((file) => file.name === "unit_maps/replicate.json")
  .data.unit_map;

// The faction's units: every unit the commander or a unit-map key names, with the
// unit types the game gives it. unit_types is an array, so a unit's own list replaces
// its base_spec's.
const unitTypes = (specPath) => {
  for (let at = specPath; at;) {
    const unit = spec(at);
    if (unit.unit_types) {
      return unit.unit_types;
    }
    at = unit.base_spec;
  }
  throw new Error(specPath + " has no unit_types");
};
const units = [
  COMMANDER,
  ...Object.values(unitMap)
    .map((item) => item.spec_id)
    .filter(Boolean),
];
const matching = (expression) =>
  units.filter((unit) => matches(expression, unitTypes(unit)));

// Every unit-type expression in the files, with where it is.
const expressions = [
  ...conditions.flatMap(({ name, condition }) =>
    Object.keys(condition)
      .filter((key) => key.startsWith("unit_type_string"))
      .map((key) => ({ name, expression: condition[key] }))
  ),
  ...entries.flatMap(({ entry }) =>
    ((entry.placement_rules || {}).unit_count_rules || []).map((rule) => ({
      name: entry.name,
      expression: rule.unit_type_string,
    }))
  ),
];

// Expressions that match no Replicate unit and are meant not to: each is a test for a
// kind of unit the faction does not have, in an entry that holds for an AI with none.
const NO_SUCH_UNIT = [
  // One of the Umbrella entries' ways to qualify.
  "Structure & (PlanetEngine | ControlModule)",
];

// The unit types of the main rows of the base game's land platoons, and of the pools
// its land platoon builds count: pa_ex1/ai/platoon_templates/platoon_templates.json
// and pa_ex1/ai/platoon_builds/platoon_land_builds.json at build 124753.
const BASE_GAME_ARMY = [
  "(Bot & Mobile) - Fabber - AirDefense - OrbitalDefense - Construction - Artillery - Tactical - Heavy - SelfDestruct - Deconstruction - Titan",
  "((Tank | Bot) & Mobile) - Fabber - AirDefense - OrbitalDefense - Construction - Artillery - Tactical - Heavy - Scout - SelfDestruct - Deconstruction - Titan",
  "((Tank | Bot) & Mobile) - Fabber - AirDefense - OrbitalDefense - Construction - Deconstruction - NukeDefense - Titan",
];
const GRUG = "/pa/units/addon/r_grug/r_grug.json";

describe("Replicate AI files", () => {
  it("names every entry once, with the faction's prefix", () => {
    const names = entries.map(({ entry }) => entry.name);
    assert.deepEqual(
      names.filter((name) => !name.startsWith("Replicate - ")),
      []
    );
    assert.equal(new Set(names).size, names.length);
  });

  it("maps each unit-map key to a unit in the unit list", () => {
    const list = readJson(path.join(REPO, "pa/units/unit_list.json")).units;
    for (const [key, item] of Object.entries(unitMap)) {
      if (item.spec_id) {
        assert.ok(list.includes(item.spec_id), key + ": not in unit_list.json");
        assert.ok(
          fs.existsSync(path.join(REPO, item.spec_id.slice(1))),
          key + ": no file " + item.spec_id
        );
      } else {
        assert.ok(matching(item.unit_types).length, key + ": matches no unit");
      }
    }
  });

  it("builds only with, and only builds, unit-map keys", () => {
    for (const { entry } of entries) {
      // An entry with a task_type and no to_build (assist, teleport) builds nothing.
      const built = entry.to_build === undefined ? [] : [entry.to_build];
      for (const key of [...built, ...entry.builders]) {
        assert.ok(Object.hasOwn(unitMap, key), entry.name + ": " + key);
      }
    }
  });

  // The engine reads string0 of these two tests as a unit-map key. A stock key would
  // name a unit the faction cannot build, and the test would never pass.
  it("tests placement and drain for Replicate units only", () => {
    for (const { name, condition } of conditions) {
      if (
        ["CanFindPlaceToBuild", "CanAffordPotentialDrain"].includes(
          condition.test_type
        )
      ) {
        assert.ok(
          Object.hasOwn(unitMap, condition.string0),
          name + ": " + condition.string0
        );
      }
    }
  });

  // An expression copied from the base game can name a type no Replicate unit has
  // (Basic, MetalProduction, Tank). The test it sits in then counts nothing for ever.
  it("counts unit types that a Replicate unit has", () => {
    const unmatched = [
      ...new Set(
        expressions
          .filter(({ expression }) => !matching(expression).length)
          .map(({ expression }) => expression)
      ),
    ];
    assert.deepEqual(unmatched.sort(), NO_SUCH_UNIT);
  });

  // The mod has no platoon files: the base game's land platoons must take the Combat
  // Grug as they take a Dox, and must leave the fabber Grug alone.
  it("gives the base game's land platoons the Combat Grug, and not the Grug", () => {
    for (const expression of BASE_GAME_ARMY) {
      assert.ok(matches(expression, unitTypes(COMBAT_GRUG)), expression);
      assert.ok(!matches(expression, unitTypes(GRUG)), expression);
    }
    assert.deepEqual(
      files.filter((file) => file.name.startsWith("platoon_")),
      []
    );
  });

  // The engine reads the two extractor keys from the commander, and looks each up in
  // the unit map. Without them it looks for the base game's extractors, and an AI
  // that cannot build those never claims a metal spot.
  it("tells the AI that the factory is the faction's metal extractor", () => {
    const names = spec(COMMANDER).ai_metal_extractor_names;
    assert.deepEqual(Object.keys(names).sort(), ["advanced", "basic"]);
    for (const key of Object.values(names)) {
      assert.equal(unitMap[key].spec_id, FACTORY);
    }
    assert.ok(spec(FACTORY).feature_requirements.includes("metal_spot"));
  });

  it("lays mines whatever the AI's personality", () => {
    const mines = entries.filter(
      ({ entry }) => entry.to_build === "ReplicateLandMine"
    );
    assert.equal(mines.length, 2);
    for (const { entry } of mines) {
      assert.ok(
        !entry.build_conditions
          .flat()
          .some(
            (condition) =>
              condition.test_type === "HasPersonalityTag" &&
              condition.string0 === "Minelayer"
          ),
        entry.name
      );
    }
  });

  // The files are made from the labs build's AI. These three tests exist on labs
  // only: the public build does not know them.
  it("uses no test the public build lacks", () => {
    const labsOnly = [
      "AllEnergySpotsFull",
      "BaseHasEmptyEnergySpot",
      "CanFindEnergySpotToBuild",
    ];
    assert.deepEqual(
      conditions.filter(({ condition }) =>
        labsOnly.includes(condition.test_type)
      ),
      []
    );
  });

  // Needs the game install at the build the files were made from, so it is skipped
  // in CI and whenever Steam has moved the install to another build.
  it("matches what scripts/derive-ai.js writes", (t) => {
    const media = process.env.PA_MEDIA || DEFAULT_MEDIA;
    const version = path.join(media, "..", "version.txt");
    const build = fs.existsSync(version)
      ? fs.readFileSync(version, "utf8").trim()
      : null;
    if (build !== SOURCE_BUILD) {
      t.skip(
        build
          ? "the install is build " + build + ", not " + SOURCE_BUILD
          : "no game install at " + media
      );
      return;
    }
    const derived = deriveAll(media);
    assert.deepEqual(
      files.map((file) => file.name).sort(),
      Object.keys(derived).sort()
    );
    for (const file of files) {
      assert.deepEqual(file.data, derived[file.name], file.name);
    }
  });
});
