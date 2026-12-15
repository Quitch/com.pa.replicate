"use strict";
// npm run derive:ai [-- --check] [-- --media=<path to the game's media folder>]
// Writes the Replicate AI files under pa/ai/ from the TITANS AI files in the base game
// install and from Penchant AI's Minelayer entries (scripts/ai-sources/). Each Replicate
// entry is one source entry with the edits in PLAN below, so a re-run after a game
// patch shows what the patch changed. --check writes nothing and fails if a file on
// disk differs from what would be written. docs/ai.md explains each edit.
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("./lib/commands.js");

const DEFAULT_MEDIA =
  "C:/Program Files (x86)/Steam/steamapps/common/Planetary Annihilation Titans/media";
// The game build the files under pa/ai/ were last made from: version.txt in the folder
// above media. Change it when a re-run on a newer build is committed.
const SOURCE_BUILD = "124753";
const OUT = path.join(REPO, "pa", "ai");
const PENCHANT = "penchant:";

// Replicate's units carry Custom5 in place of the base game's Custom58.
const FACTORY = "Structure & Factory & Custom5";

const UNIT_MAP = {
  ReplicateCommander: { unit_types: "Commander & Custom5" },
  ReplicateFactory: {
    spec_id: "/pa/units/addon/factory_1_ai/factory_1_ai.json",
  },
  ReplicateGrug: { spec_id: "/pa/units/addon/r_grug/r_grug.json" },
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
  ReplicateLandMine: { spec_id: "/pa/units/addon/r_mine/r_mine.json" },
};

// Source unit-map key -> Replicate key. A builder with no entry here is dropped: the
// faction has no unit of that kind.
const KEYS = {
  Commander: "ReplicateCommander",
  AnyBasicFabber: "ReplicateGrug",
  AnyAdvancedFabber: "ReplicateGrug",
  BasicBotFabber: "ReplicateGrug",
  AdvancedBotFabber: "ReplicateGrug",
  BasicBotCombatFabber: "ReplicateGrug",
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
  LandMine: "ReplicateLandMine",
};

// Source unit-type expression -> Replicate expression, wherever it appears.
const TYPES = {
  // The Replicate factory is also the faction's metal extractor, and it does not carry
  // Construction or MetalProduction.
  "Structure & Factory & Construction - Orbital": FACTORY,
  "(Factory & Construction) - Orbital - NukeDefense - Nuke - SelfDestruct":
    FACTORY,
  "Structure & MetalProduction": FACTORY,
  // Penchant lays mines at bases with no factory. Every Replicate base has one.
  "Structure & (Factory | Teleporter) - Artillery": "Structure & Teleporter",
  "Structure - Factory - CombatFabBuild": "Structure - CombatFabBuild",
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
const swapTest = (entry, match, replacement) => {
  entry.build_conditions = entry.build_conditions.map((group) =>
    group.map((condition) => (match(condition) ? replacement : condition))
  );
};
const firstGroupOnly = (entry) => {
  entry.build_conditions = entry.build_conditions.slice(0, 1);
};
const desireEnergy = (entry) => {
  swapTest(entry, isTest("DesireMetal"), test("DesireEnergy"));
  entry.priority -= 1;
};
const oneAtATime = (entry) => {
  entry.instance_count = 1;
  entry.shared_instance_count = "ReplicateLandMine";
};

const ECONOMY = "fabber_builds/fabber_economy_builds.json";
const DEFENSE = "fabber_builds/fabber_defense_builds.json";
const INTEL = "fabber_builds/fabber_intel_builds.json";
const MISC = "fabber_builds/fabber_misc_builds.json";
const LAND = "factory_builds/factory_land_builds.json";
const MINES = PENCHANT + "penchant_fabber_minelayer.json";

// [source file, source entry, Replicate name suffix, edit].
const PLAN = {
  "fabber_builds/replicate/commander_economy_builds.json": [
    [
      "fabber_builds/commander_economy_builds.json",
      "Basic Metal Extractor - cdr Desire",
      "Factory - cdr Desire",
      firstGroupOnly,
    ],
    [
      "fabber_builds/commander_economy_builds.json",
      "Basic Metal Extractor - cdr Desire",
      "Factory - cdr Desire Energy",
      (entry) => {
        firstGroupOnly(entry);
        desireEnergy(entry);
      },
    ],
    [
      "fabber_builds/fabber_land_builds.json",
      "Basic Bot Factory",
      "Factory - cdr",
      (entry, sources) => {
        const extractor = sources.entry(
          "fabber_builds/commander_economy_builds.json",
          "Basic Metal Extractor - cdr Desire"
        );
        entry.build_conditions = [
          [
            test("CanAffordPotentialDrain", { string0: "BasicBotFactory" }),
            test("CanFindMetalSpotToBuildBasic", { boolean: true }),
          ],
        ];
        entry.builders = ["Commander"];
        entry.base_sort = extractor.base_sort;
        entry.placement_rules = extractor.placement_rules;
        delete entry.min_num_assisters;
        delete entry.max_num_assisters;
      },
    ],
  ],
  "fabber_builds/replicate/fabber_economy_builds.json": [
    [
      ECONOMY,
      "Basic Metal Extractor - Desire - Area",
      "Factory - Desire - Area",
    ],
    [
      ECONOMY,
      "Basic Metal Extractor - Expand - Area 1",
      "Factory - Expand - Area 1",
    ],
    [
      ECONOMY,
      "Basic Metal Extractor - Expand - Area Alone",
      "Factory - Expand - Area Alone",
    ],
    [
      ECONOMY,
      "Basic Metal Extractor - Expand Low Pri - Area",
      "Factory - Expand Low Pri - Area",
    ],
    [ECONOMY, "Basic Metal Extractor - Desire", "Factory - Desire"],
    [
      ECONOMY,
      "Basic Metal Extractor - Desire",
      "Factory - Desire Energy",
      desireEnergy,
    ],
    [ECONOMY, "Basic Metal Extractor - Expand 1", "Factory - Expand 1"],
    [
      ECONOMY,
      "Basic Metal Extractor - Expand Low Pri",
      "Factory - Expand Low Pri",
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
    ],
  ],
  "fabber_builds/replicate/fabber_misc_builds.json": [
    [MISC, "Fabber Assist", "Fabber Assist"],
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
  "fabber_builds/replicate/minelayer.json": [
    [
      MINES,
      "Minelayer - Basic Mine Defense - Field",
      "Land Mine - Field",
      (entry) => {
        dropTests(entry, isTest("HasPersonalityTag", "Minelayer"));
        oneAtATime(entry);
      },
    ],
    [
      MINES,
      "Minelayer - Basic Mine Defense - Mex",
      "Land Mine - Factory",
      (entry) => {
        dropTests(entry, isTest("HasPersonalityTag", "Minelayer"));
        oneAtATime(entry);
      },
    ],
  ],
  "factory_builds/replicate/factory_land_builds.json": [
    [
      LAND,
      "Advanced Bot Fabber",
      "Grug",
      (entry) => {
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
      const candidates = file.startsWith(PENCHANT)
        ? [path.join(__dirname, "ai-sources", file.slice(PENCHANT.length))]
        : // TITANS loads the pa_ex1 copy of a path where there is one.
          [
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

function deriveAll(media) {
  const sources = loadSources(media);
  const files = {
    "unit_maps/replicate.json": { unit_map: UNIT_MAP },
  };
  for (const [file, plan] of Object.entries(PLAN)) {
    files[file] = { build_list: plan.map((item) => derive(sources, item)) };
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
