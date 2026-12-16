"use strict";
// npm run derive:ai [-- --check] [-- --media=<path to the game's media folder>]
// Writes the Replicate AI files under pa/ai/ from the TITANS AI files in the base game
// install. Each Replicate entry is one source entry with the edits in PLAN below, so a
// re-run after a game patch shows what the patch changed. --check writes nothing and
// fails if a file on disk differs from what would be written. docs/ai.md explains each
// edit. The unit types of the units the entries build are read from this repository's
// units and from Replicate's copy in test/fixtures/, so refresh that copy when
// Replicate changes them.
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("./lib/commands.js");
const { resolved } = require("./lib/specs.js");
const { matches } = require("./lib/unit-types.js");

const DEFAULT_MEDIA =
  "C:/Program Files (x86)/Steam/steamapps/common/Planetary Annihilation Titans/media";
// The game build the files under pa/ai/ were last made from: version.txt in the folder
// above media. Change it when a re-run on a newer build is committed.
const SOURCE_BUILD = "124753";
const OUT = path.join(REPO, "pa", "ai");

// Replicate's units carry Custom5 in place of the base game's Custom58.
const FACTORY = "Structure & Factory & Custom5";

const UNIT_MAP = {
  ReplicateCommander: { unit_types: "Commander & Custom5" },
  ReplicateFactory: {
    spec_id: "/pa/units/addon/factory_1_ai/factory_1_ai.json",
  },
  ReplicateFabberGrug: { spec_id: "/pa/units/addon/r_grug/r_grug.json" },
  ReplicateCombatGrug: {
    spec_id: "/pa/units/addon/r_grug_combat/r_grug_combat.json",
  },
  ReplicateLandDefense: {
    spec_id: "/pa/units/addon/r_turret_1/r_turret_1.json",
  },
  ReplicateAirDefense: {
    spec_id: "/pa/units/addon/r_air_defense/r_air_defense.json",
  },
  ReplicateUmbrella: { spec_id: "/pa/units/addon/r_umbrella/r_umbrella.json" },
  ReplicateRadar: { spec_id: "/pa/units/addon/r_radar/r_radar.json" },
  ReplicateArtillery: {
    spec_id: "/pa/units/addon/r_artillery/r_artillery.json",
  },
  ReplicateTeleporter: {
    spec_id: "/pa/units/addon/r_teleporter/r_teleporter.json",
  },
};

// Source unit-map key -> Replicate key. A builder with no entry here is dropped: the
// faction has no unit of that kind.
const KEYS = {
  Commander: "ReplicateCommander",
  AnyBasicFabber: "ReplicateFabberGrug",
  AnyAdvancedFabber: "ReplicateFabberGrug",
  BasicBotFabber: "ReplicateFabberGrug",
  AdvancedBotFabber: "ReplicateFabberGrug",
  BasicBotCombatFabber: "ReplicateFabberGrug",
  AdvancedBotFactory: "ReplicateFactory",
  BasicBotFactory: "ReplicateFactory",
  BasicMetalExtractor: "ReplicateFactory",
  BasicAssaultBot: "ReplicateCombatGrug",
  BasicLandDefenseSingle: "ReplicateLandDefense",
  BasicAirDefense: "ReplicateAirDefense",
  Umbrella: "ReplicateUmbrella",
  BasicRadar: "ReplicateRadar",
  LongRangeArtillery: "ReplicateArtillery",
  Teleporter: "ReplicateTeleporter",
};

// Source unit-type expression -> Replicate expression, wherever it appears.
const TYPES = {
  // The Replicate factory is also the faction's metal extractor, and it does not carry
  // Construction or MetalProduction.
  "Structure & Factory & Construction - Orbital": FACTORY,
  "(Factory & Construction) - Orbital - NukeDefense - Nuke - SelfDestruct":
    FACTORY,
  "Structure & MetalProduction": FACTORY,
};

const KEY_FIELDS = { CanFindPlaceToBuild: true, CanAffordPotentialDrain: true };
const TYPE_FIELDS = ["unit_type_string0", "unit_type_string1"];

const test = (testType, fields) => ({ test_type: testType, ...fields });
const isTest = (testType, string0) => (condition) =>
  condition.test_type === testType &&
  (string0 === undefined || condition.string0 === string0);
const dropTests = (entry, match) => {
  entry.build_conditions = entry.build_conditions.map((group) =>
    group.filter((condition) => !match(condition))
  );
};
// Fails unless exactly one condition matches, so a game patch that renames or adds the
// test is caught. The
// replacement is a condition, or a function of the condition it replaces.
const swapTest = (entry, match, replacement) => {
  let swapped = 0;
  entry.build_conditions = entry.build_conditions.map((group) =>
    group.map((condition) => {
      if (!match(condition)) {
        return condition;
      }
      swapped += 1;
      return typeof replacement === "function"
        ? replacement(condition)
        : replacement;
    })
  );
  if (swapped !== 1) {
    throw new Error(entry.name + " has " + swapped + " tests to swap, not 1");
  }
};

// Adds keys after the named key, where the base game's entries hold them.
const insertAfter = (entry, key, added) => {
  const keys = Object.entries(entry);
  for (const [name] of keys) {
    delete entry[name];
  }
  for (const [name, value] of keys) {
    entry[name] = value;
    if (name === key) {
      Object.assign(entry, added);
    }
  }
};
// A factory takes as many assisters as the base game's Basic Bot Factory entry, whose
// builders include the Commander and the fabbers. The base game's extractor entries
// take none.
const factoryAssisters = (entry, sources) => {
  const factory = sources.entry(
    "fabber_builds/fabber_land_builds.json",
    "Basic Bot Factory"
  );
  const added = {
    min_num_assisters: factory.min_num_assisters,
    max_num_assisters: factory.max_num_assisters,
  };
  for (const [name, value] of Object.entries(added)) {
    if (!Number.isInteger(value)) {
      throw new TypeError("Basic Bot Factory has no " + name);
    }
  }
  if (!("priority" in entry)) {
    throw new Error(entry.name + " has no priority to put the assisters after");
  }
  insertAfter(entry, "priority", added);
};

const ECONOMY = "fabber_builds/fabber_economy_builds.json";
const DEFENSE = "fabber_builds/fabber_defense_builds.json";
const INTEL = "fabber_builds/fabber_intel_builds.json";
const MISC = "fabber_builds/fabber_misc_builds.json";
const LAND = "factory_builds/factory_land_builds.json";

// [source file, source entry, Replicate name suffix, edit].
const PLAN = {
  "fabber_builds/replicate/commander_economy_builds.json": [
    [
      "fabber_builds/commander_economy_builds.json",
      "Basic Metal Extractor - cdr Desire",
      "Factory - cdr",
      (entry, sources) => {
        // As for the Grugs: the Commander builds a factory whenever a metal spot is
        // free, beside the Grugs and with no count shared with theirs.
        entry.build_conditions = [
          [test("CanFindMetalSpotToBuildBasic", { boolean: true })],
        ];
        delete entry.shared_instance_count;
        factoryAssisters(entry, sources);
      },
    ],
  ],
  "fabber_builds/replicate/fabber_economy_builds.json": [
    [
      ECONOMY,
      "Basic Metal Extractor - Desire",
      "Factory",
      (entry, sources) => {
        // A Grug builds a factory whenever a metal spot is free, as many at once as
        // there are Grugs to build them. Grugs cannot assist, so there is no area build.
        entry.build_conditions = [
          [test("CanFindMetalSpotToBuildBasic", { boolean: true })],
        ];
        delete entry.shared_instance_count;
        factoryAssisters(entry, sources);
      },
    ],
  ],
  "fabber_builds/replicate/fabber_defense_builds.json": [
    [DEFENSE, "Basic Air Defense - Mex", "Air Defense - Factory"],
    [DEFENSE, "Basic Land Defense Single - Mex", "Land Defense - Factory"],
    [DEFENSE, "Basic Air Defense", "Air Defense"],
    [DEFENSE, "Basic Air Defense - Threat", "Air Defense - Threat"],
    [DEFENSE, "Basic Land Defense Single", "Land Defense"],
    [DEFENSE, "Basic Land Defense Single - Threat", "Land Defense - Threat"],
    [DEFENSE, "Umbrella", "Umbrella"],
    [DEFENSE, "Umbrella - Rush", "Umbrella - Rush"],
  ],
  "fabber_builds/replicate/fabber_intel_builds.json": [
    [INTEL, "Basic Radar", "Radar"],
    [INTEL, "Basic Radar - Need for Ranged", "Radar - Need for Ranged"],
    [INTEL, "Basic Radar - Have none", "Radar - Have none"],
  ],
  "fabber_builds/replicate/fabber_offense_builds.json": [
    [
      "fabber_builds/fabber_offense_builds.json",
      "Long Range Artillery",
      "Long Range Artillery",
      (entry) => {
        // The base game asks for five factories or energy plants in the base. A
        // Replicate base is its factories, one to a metal spot, so it asks for two.
        swapTest(
          entry,
          (condition) =>
            condition.test_type === "UnitCountInBase" &&
            condition.unit_type_string0 ===
              "Structure & (EnergyProduction | Factory)" &&
            condition.compare0 === ">=",
          (condition) => ({ ...condition, value0: 2 })
        );
      },
    ],
  ],
  "fabber_builds/replicate/fabber_misc_builds.json": [
    [
      MISC,
      "Fabber Assist",
      "Fabber Assist",
      (entry) => {
        // A Grug's build arm cannot assist, so only the Commander takes the task.
        entry.builders = ["Commander"];
      },
    ],
    [MISC, "Teleporter - Need Land", "Teleporter - Need Land"],
    [
      MISC,
      "Teleporter - Other Planet Needs Fabber",
      "Teleporter - Other Planet Needs Fabber",
    ],
    [MISC, "Teleporter", "Teleporter"],
    [MISC, "Teleporter - Not Alone", "Teleporter - Not Alone"],
    [MISC, "Teleport Fabber To Planet", "Teleport Fabber To Planet"],
  ],
  "factory_builds/replicate/factory_land_builds.json": [
    [
      LAND,
      "Advanced Bot Fabber",
      "Fabber Grug",
      (entry) => {
        // A Grug fights as a Combat Grug does, so a threatened base still builds them.
        dropTests(entry, isTest("BaseThreatened"));
        // The base game builds its first advanced fabber in a group of its own; the
        // personality's minimum of advanced fabbers takes its place, as the minimum of
        // basic fabbers does in the base game's Basic Bot Fabber entry.
        entry.build_conditions = entry.build_conditions.filter(
          (group) => !group.some(isTest("UnitCountOnPlanet"))
        );
        entry.build_conditions.push([
          test("MetMinAdvancedFabberCount", { boolean: false }),
        ]);
        // NeedAdvancedBotFabber does not count the Replicate factory, so it never
        // passes. Two Grugs for each factory on the planet take its place.
        swapTest(
          entry,
          isTest("NeedAdvancedBotFabber"),
          test("UnitRatioOnPlanet", {
            unit_type_string0: "Fabber & Custom5",
            unit_type_string1: "Factory & Custom5",
            compare0: "<",
            value0: 2,
          })
        );
      },
    ],
    [
      LAND,
      "Advanced Assault Bot",
      "Combat Grug",
      (entry) => {
        entry.to_build = "BasicAssaultBot";
      },
    ],
  ],
};

function mediaDir(argv) {
  const flag = argv.find((arg) => arg.startsWith("--media="));
  return flag
    ? flag.slice("--media=".length)
    : process.env.PA_MEDIA || DEFAULT_MEDIA;
}

function loadSources(media) {
  const cache = new Map();
  const read = (file) => {
    if (!cache.has(file)) {
      // TITANS loads the pa_ex1 copy of a path where there is one.
      const candidates = [
        path.join(media, "pa_ex1", "ai", file),
        path.join(media, "pa", "ai", file),
      ];
      const found = candidates.find((candidate) => fs.existsSync(candidate));
      if (!found) {
        throw new Error("no source file " + file + " under " + media);
      }
      cache.set(
        file,
        JSON.parse(fs.readFileSync(found, "utf8").replace(/^\uFEFF/, ""))
      );
    }
    return cache.get(file);
  };
  return {
    file: read,
    entry(file, name) {
      const found = read(file).build_list.filter((item) => item.name === name);
      if (found.length !== 1) {
        throw new Error(
          file +
            ": expected one entry named " +
            JSON.stringify(name) +
            ", found " +
            found.length
        );
      }
      return structuredClone(found[0]);
    },
  };
}

function mapKey(key, where) {
  if (!Object.hasOwn(KEYS, key)) {
    throw new Error(where + ": no Replicate unit for " + JSON.stringify(key));
  }
  return KEYS[key];
}

function mapTypes(value) {
  return Object.hasOwn(TYPES, value) ? TYPES[value] : value;
}

function mapBuilders(builders, name) {
  const mapped = [
    ...new Set(
      builders
        .filter((builder) => Object.hasOwn(KEYS, builder))
        .map((builder) => KEYS[builder])
    ),
  ];
  if (!mapped.length) {
    throw new Error(name + ": no Replicate builder");
  }
  return mapped;
}

function mapCondition(condition, name) {
  if (KEY_FIELDS[condition.test_type]) {
    condition.string0 = mapKey(condition.string0, name);
  }
  for (const field of TYPE_FIELDS) {
    if (condition[field] !== undefined) {
      condition[field] = mapTypes(condition[field]);
    }
  }
}

function derive(sources, [file, sourceName, suffix, edit]) {
  const entry = sources.entry(file, sourceName);
  if (edit) {
    edit(entry, sources);
  }
  const name = "Replicate - " + suffix;
  entry.name = name;
  if (entry.to_build !== undefined) {
    entry.to_build = mapKey(entry.to_build, name);
  }
  if (entry.builders) {
    entry.builders = mapBuilders(entry.builders, name);
  }
  for (const condition of (entry.build_conditions || []).flat()) {
    mapCondition(condition, name);
  }
  for (const rule of (entry.placement_rules || {}).unit_count_rules || []) {
    rule.unit_type_string = mapTypes(rule.unit_type_string);
  }
  return entry;
}

// Count tests that take a boolean count units still being built when it is true. An
// entry's count of the unit it builds includes them, so two builders do not both start
// one while the first is unfinished. A count of other units, such as a teleporter that
// must exist to be used, still counts finished units only.
const BOOLEAN_COUNTS = {
  UnitCount: true,
  UnitCountOnPlanet: true,
  AlliedUnitCountOnPlanet: true,
};

function countUnfinished(entry) {
  const unit = UNIT_MAP[entry.to_build];
  if (!unit || !unit.spec_id) {
    return;
  }
  const types = resolved(unit.spec_id, "unit_types");
  for (const condition of (entry.build_conditions || []).flat()) {
    if (
      BOOLEAN_COUNTS[condition.test_type] &&
      matches(condition.unit_type_string0, types)
    ) {
      condition.boolean = true;
    }
  }
}

function deriveAll(media) {
  const sources = loadSources(media);
  const files = {
    "unit_maps/replicate.json": { unit_map: UNIT_MAP },
  };
  for (const [file, plan] of Object.entries(PLAN)) {
    const buildList = plan.map((item) => derive(sources, item));
    // A Replicate builder takes any fabber task, with no limit on how many builders
    // run each one at once. Teleporters, and sending a Grug through one, keep the base
    // game's limit.
    if (file.startsWith("fabber_builds/")) {
      for (const entry of buildList) {
        if (
          entry.to_build !== "ReplicateTeleporter" &&
          entry.task_type !== "TeleportFabberToPlanet"
        ) {
          entry.instance_count = -1;
        }
      }
    }
    for (const entry of buildList) {
      countUnfinished(entry);
    }
    files[file] = { build_list: buildList };
  }
  return files;
}

// A file under pa/ai/ that the script does not write, such as one left by a renamed
// output, would still ship and load.
function removeUnwritten(files, check) {
  const found = [];
  if (!fs.existsSync(OUT)) {
    return found;
  }
  for (const file of fs.readdirSync(OUT, { recursive: true })) {
    const relative = file.split(path.sep).join("/");
    if (relative.endsWith(".json") && !Object.hasOwn(files, relative)) {
      found.push(relative + " (not written by this script)");
      if (!check) {
        fs.rmSync(path.join(OUT, file));
      }
    }
  }
  return found;
}

async function main(argv) {
  const check = argv.includes("--check");
  const prettier = require("prettier");
  const files = deriveAll(mediaDir(argv));
  // Before the writes: on a case-insensitive file system a write to a name that
  // differs only in case lands in the old file, which the sweep would then delete.
  const stale = removeUnwritten(files, check);
  for (const [file, data] of Object.entries(files)) {
    const target = path.join(OUT, file);
    const text = await prettier.format(JSON.stringify(data), {
      ...(await prettier.resolveConfig(target)),
      filepath: target,
      endOfLine: "lf",
    });
    const current = fs.existsSync(target)
      ? fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n")
      : null;
    if (current === text) {
      continue;
    }
    stale.push(file);
    if (!check) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
  }
  const total = Object.keys(files).length;
  if (check && stale.length) {
    throw new Error(
      "pa/ai differs from the derived files: " +
        stale.join(", ") +
        ". Run npm run derive:ai, or change scripts/derive-ai.js to match."
    );
  }
  console.log(
    "derive-ai: " +
      total +
      " files, " +
      (check ? "all up to date" : stale.length + " written or removed")
  );
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error("derive-ai: " + error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  DEFAULT_MEDIA,
  KEYS,
  PLAN,
  SOURCE_BUILD,
  UNIT_MAP,
  deriveAll,
};
