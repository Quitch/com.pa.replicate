"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("../scripts/lib/commands.js");

const GRUG = "/pa/units/addon/r_grug/r_grug.json";
const COMBAT_GRUG = "/pa/units/addon/r_grug_combat/r_grug_combat.json";
const FACTORY = "/pa/units/addon/factory_1/factory_1.json";
const AI_FACTORY = "/pa/units/addon/factory_1_ai/factory_1_ai.json";

const read = (file) => fs.readFileSync(path.join(REPO, file), "utf8");
const spec = (specPath) => JSON.parse(read(specPath.slice(1)));
const unitList = () => spec("/pa/units/unit_list.json").units;
const hasBuildBarIcon = (specPath) =>
  fs.existsSync(
    path.join(REPO, specPath.slice(1).replace(/\.json$/, "_icon_buildbar.png"))
  );

// Only the AI builds these, so the build bar must have no slot for them.
const assertNoBuildBarSlot = (specPath) => {
  const dir = path.join(REPO, "ui", "mods", "pa.mla.unit.replicate");
  const name = path.basename(specPath, ".json");
  for (const file of fs.readdirSync(dir, { recursive: true })) {
    if (String(file).endsWith(".js")) {
      assert.doesNotMatch(
        read(path.join("ui/mods/pa.mla.unit.replicate", String(file))),
        new RegExp(name),
        String(file)
      );
    }
  }
};

describe("Combat Grug", () => {
  const grug = spec(GRUG);
  const combat = spec(COMBAT_GRUG);

  it("inherits from the Grug", () => {
    assert.equal(combat.base_spec, GRUG);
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

  it("changes nothing else but its name and description", () => {
    assert.deepEqual(Object.keys(combat).sort(), [
      "base_spec",
      "description",
      "display_name",
      "unit_types",
    ]);
  });

  it("is in the unit list", () => {
    assert.ok(unitList().includes(COMBAT_GRUG));
  });

  it("has the icon the game shows for a selected unit", () => {
    assert.ok(hasBuildBarIcon(COMBAT_GRUG));
  });

  it("has no build bar slot", () => {
    assertNoBuildBarSlot(COMBAT_GRUG);
  });
});

describe("AI factory", () => {
  const factory = spec(FACTORY);
  const aiFactory = spec(AI_FACTORY);

  // A player's factory repeats a Grug order from the moment it is complete. Under the
  // AI that order ran beside the AI's own, so the AI builds a factory without it.
  it("is the factory without the repeating Grug order", () => {
    assert.equal(factory.factory.initial_build_spec, GRUG);
    assert.equal(factory.factory.default_build_stance, "Continuous");
    const expected = structuredClone(factory);
    delete expected.factory.initial_build_spec;
    delete expected.factory.default_build_stance;
    expected.description = aiFactory.description;
    assert.deepEqual(aiFactory, expected);
    assert.notEqual(aiFactory.description, factory.description);
  });

  // si_name defaults to the unit file's name, which has no strategic icon.
  it("shows the factory's strategic icon", () => {
    assert.equal(aiFactory.si_name, "factory_1");
  });

  it("is in the unit list", () => {
    assert.ok(unitList().includes(AI_FACTORY));
  });

  it("has the icon the game shows for a selected unit", () => {
    assert.ok(hasBuildBarIcon(AI_FACTORY));
  });

  it("has no build bar slot", () => {
    assertNoBuildBarSlot(AI_FACTORY);
  });
});
