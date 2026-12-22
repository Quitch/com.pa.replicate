"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("../scripts/lib/commands.js");
const {
  inReplicate,
  inRepo,
  resolved,
  spec,
} = require("../scripts/lib/specs.js");

const GRUG = "/pa/units/addon/r_grug/r_grug.json";
const COMBAT_GRUG = "/pa/units/addon/r_grug_combat/r_grug_combat.json";
const FACTORY = "/pa/units/addon/factory_1/factory_1.json";
const AI_FACTORY = "/pa/units/addon/factory_1_ai/factory_1_ai.json";

const unitList = () => spec("/pa/units/unit_list.json").units;
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(path.join(dir, entry.name))
        : [path.join(dir, entry.name)]
    );
const hasBuildBarIcon = (specPath) =>
  fs.existsSync(
    path.join(REPO, specPath.slice(1).replace(/\.json$/, "_icon_buildbar.png"))
  );

describe("the mod's own units", () => {
  // Only the AI builds them. A unit shows on the build bar only if a scene script
  // gives it a slot, and the mod has no scene scripts.
  it("have no build bar slot", () => {
    const modinfo = JSON.parse(
      fs.readFileSync(path.join(REPO, "modinfo.json"), "utf8")
    );
    assert.equal(modinfo.scenes, undefined);
    assert.ok(!fs.existsSync(path.join(REPO, "ui")));
  });

  it("are in the unit list, with the icon the game shows for a selected unit", () => {
    for (const specPath of [COMBAT_GRUG, AI_FACTORY]) {
      assert.ok(inRepo(specPath), specPath);
      assert.ok(unitList().includes(specPath), specPath);
      assert.ok(hasBuildBarIcon(specPath), specPath);
    }
  });
});

describe("Combat Grug", () => {
  const grug = spec(GRUG);
  const combat = spec(COMBAT_GRUG);

  it("inherits from Replicate's Grug", () => {
    assert.equal(combat.base_spec, GRUG);
    assert.ok(!inRepo(GRUG));
  });

  // unit_types is an array, so the engine replaces the Grug's list with this one
  // whole: every type the Combat Grug keeps has to be listed again.
  // Fabber makes the AI use a unit as a builder. Construction keeps the base game's
  // land platoons from taking it, and stops the AI attacking a lone commander with it.
  it("has the Grug's unit types without Fabber and Construction, in the same order", () => {
    const dropped = ["UNITTYPE_Fabber", "UNITTYPE_Construction"];
    for (const type of dropped) {
      assert.ok(grug.unit_types.includes(type), type);
    }
    assert.deepEqual(
      combat.unit_types,
      grug.unit_types.filter((type) => !dropped.includes(type))
    );
  });

  // Players cannot tell it from a Grug. The name and description are written out:
  // Community Mods reads a mod's unit file without its base_spec, and a unit with no
  // display_name stops it loading any of the mod's unit names.
  it("has the Grug's name and description", () => {
    assert.equal(combat.display_name, grug.display_name);
    assert.equal(combat.description, grug.description);
  });

  it("changes nothing else but its animation, attachable block, and capture effect", () => {
    assert.deepEqual(Object.keys(combat).sort(), [
      "attachable",
      "base_spec",
      "description",
      "display_name",
      "events",
      "model",
      "unit_types",
    ]);
    assert.deepEqual(Object.keys(combat.model), ["animtree"]);
    assert.deepEqual(Object.keys(combat.events), ["captured"]);
  });

  // The Grug is transportable with no attachable block, so the server logs a
  // "Transportable error" for each one. model is an object, so the Combat Grug's
  // animtree replaces the Grug's and keeps the rest of its model.
  it("carries the attachable block the Grug lacks", () => {
    assert.equal(grug.attachable, undefined);
    assert.deepEqual(Object.keys(combat.attachable.offsets).sort(), [
      "head",
      "root",
    ]);
  });

  // The Grug's model has no bone_recoil_gun, so its recoil control makes the client
  // log "Could not find bone" for each unit.
  it("animates as the Grug, without the recoil control for a bone the model lacks", () => {
    const isRecoil = (control) =>
      control.type === "recoil" && control.bone === "bone_recoil_gun";
    const tree = spec(combat.model.animtree);
    const grugTree = spec(grug.model.animtree);
    assert.equal(grugTree.skeleton_controls.filter(isRecoil).length, 1);
    assert.deepEqual(tree, {
      ...grugTree,
      skeleton_controls: grugTree.skeleton_controls.filter(
        (control) => !isRecoil(control)
      ),
    });
  });
});

describe("AI factory", () => {
  const factory = spec(FACTORY);
  const aiFactory = spec(AI_FACTORY);

  // Replicate's factory repeats a Grug order from the moment it is complete. Under the
  // AI that order ran beside the AI's own, so the AI builds a factory without it. It also
  // names no side for its units to leave by (rolloff_dirs), and on uneven ground some never
  // left; the AI's factory sends them down its ramp (see "Factory" in docs/ai.md).
  // Players cannot tell it from Replicate's factory: it keeps its name and description.
  it("is Replicate's factory without the repeating Grug order, with an exit side and a capture effect", () => {
    assert.ok(!inRepo(FACTORY));
    assert.equal(factory.factory.initial_build_spec, GRUG);
    assert.equal(factory.factory.default_build_stance, "Continuous");
    assert.equal(factory.events.captured, undefined);
    assert.equal(factory.rolloff_dirs, undefined);
    const expected = structuredClone(factory);
    delete expected.factory.initial_build_spec;
    delete expected.factory.default_build_stance;
    expected.events.captured = aiFactory.events.captured;
    expected.rolloff_dirs = [[0, -1, 0]];
    assert.deepEqual(aiFactory, expected);
  });

  // si_name defaults to the unit file's name, which has no strategic icon.
  it("shows the factory's strategic icon", () => {
    assert.equal(aiFactory.si_name, "factory_1");
  });
});

// From build 124753 each base-game unit has an events.captured effect. Only the
// commanders' base spec has one, so Replicate's other units have none. Most base-game
// units size it by the larger of mesh_bounds x and y, over 10 for a land unit and 20
// for a structure, between 0.4 and 5.0 (see CLAUDE.md for the rest of the rule). The
// Dox and Nuclear Missile Launcher, the sizes of these two units, follow it.
function stockCaptureEffect(specPath) {
  const structure = resolved(specPath, "unit_types").includes(
    "UNITTYPE_Structure"
  );
  const [x, y] = resolved(specPath, "mesh_bounds");
  const scale = Math.max(x, y) / (structure ? 20 : 10);
  return {
    effect_spec: structure
      ? "/pa/effects/specs/capture_fx_structure.pfx"
      : "/pa/effects/specs/capture_fx.pfx",
    effect_scale: Math.round(Math.min(5, Math.max(0.4, scale)) * 100) / 100,
    effect_attached: true,
  };
}

describe("capture effect", () => {
  for (const specPath of [COMBAT_GRUG, AI_FACTORY]) {
    it("of " + specPath + " is the base game's, sized by its rule", () => {
      assert.deepEqual(
        resolved(specPath, "events").captured,
        stockCaptureEffect(specPath)
      );
    });
  }
});

describe("load order", () => {
  // Between server mods that ship one path, the lower priority wins. This mod has
  // Replicate's priority, so it must not ship one of Replicate's paths. The unit list
  // is the exception: Community Mods merges the lists into a mod that mounts first.
  // The fixture holds Replicate's JSON only, so other files are not checked.
  it("ships no file at a path where Replicate ships JSON", () => {
    const shared = walk(path.join(REPO, "pa"))
      .map((file) => "/" + path.relative(REPO, file).replace(/\\/g, "/"))
      .filter(inReplicate);
    assert.deepEqual(shared, ["/pa/units/unit_list.json"]);
  });
});
