"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { REPO } = require("../scripts/lib/commands.js");
const { DEFAULT_MEDIA } = require("../scripts/derive-ai.js");

const MEDIA = process.env.PA_MEDIA || DEFAULT_MEDIA;
const ICONS = "ui/main/atlas/icon_atlas/img/strategic_icons";
const LISTS = [
  ["pa/units/unit_list.json", "units"],
  ["pa/units/commanders/commander_list.json", "commanders"],
];
// Units the labs build has and the public build does not. The lists name them: without
// its line nobody can build the unit on the labs build, and a line for a unit the game
// does not have only puts an error in the log.
const LABS_ONLY = ["/pa/units/land/geothermal/geothermal.json"];

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const list = ([file, key]) => readJson(path.join(REPO, file))[key];
const inRepo = (specPath) => fs.existsSync(path.join(REPO, specPath.slice(1)));
// TITANS loads the pa_ex1 copy of a /pa/ path where there is one.
const installFile = (relative) =>
  [relative.replace(/^pa\//, "pa_ex1/"), relative]
    .map((candidate) => path.join(MEDIA, candidate))
    .find((candidate) => fs.existsSync(candidate));
const isReplicate = (specPath) =>
  /^\/pa\/units\/(addon|commanders\/replicate_)/.test(specPath);

const iconNames = () => {
  const modinfo = readJson(path.join(REPO, "modinfo.json"));
  let icons = [];
  const strategicIcons = function (next) {
    if (arguments.length) {
      icons = next;
    }
    return icons;
  };
  vm.runInNewContext(
    fs.readFileSync(
      path.join(REPO, modinfo.scenes.icon_atlas[0].replace(/^coui:\/\//, "")),
      "utf8"
    ),
    { model: { strategicIcons }, console }
  );
  return icons;
};

describe("unit and commander lists", () => {
  it("name each unit once", () => {
    for (const item of LISTS) {
      const entries = list(item);
      assert.equal(new Set(entries).size, entries.length, item[0]);
    }
  });

  it("name only Replicate units that this mod has", () => {
    for (const item of LISTS) {
      const missing = list(item).filter(
        (specPath) => isReplicate(specPath) && !inRepo(specPath)
      );
      assert.deepEqual(missing, [], item[0]);
    }
  });

  it("put the commander in both lists", () => {
    const commanders = list(LISTS[1]).filter(isReplicate);
    assert.equal(commanders.length, 1);
    assert.ok(list(LISTS[0]).includes(commanders[0]));
  });

  // The game has no way to add to a list, so each file is the base game's list with
  // the faction's units added, and a game patch that adds a unit leaves it stale: with
  // the mod on, nobody can build that unit. Needs the game install, so CI skips it.
  it("hold every unit of the installed game, and no unit it lacks", (t) => {
    if (!fs.existsSync(MEDIA)) {
      t.skip("no game install at " + MEDIA);
      return;
    }
    for (const item of LISTS) {
      const ours = list(item);
      const stock = readJson(installFile(item[0]))[item[1]];
      assert.deepEqual(
        stock.filter((specPath) => !ours.includes(specPath)),
        [],
        item[0] + " lacks units the game has"
      );
      assert.deepEqual(
        ours.filter(
          (specPath) =>
            !isReplicate(specPath) &&
            !stock.includes(specPath) &&
            !LABS_ONLY.includes(specPath)
        ),
        [],
        item[0] + " names units the game does not have"
      );
    }
  });
});

describe("strategic icons", () => {
  const names = iconNames();

  it("have an image for every name the icon_atlas script adds", () => {
    for (const name of names) {
      assert.ok(
        fs.existsSync(path.join(REPO, ICONS, "icon_si_" + name + ".png")),
        name
      );
    }
  });

  it("are added for every image the mod ships", () => {
    const shipped = fs
      .readdirSync(path.join(REPO, ICONS))
      .map((file) => file.replace(/^icon_si_|\.png$/g, ""));
    assert.deepEqual(shipped.sort(), [...names].sort());
  });

  // A unit's icon is icon_si_<si_name>.png, and si_name defaults to the name of the
  // unit's file. A unit whose name is not in the list shows a blank icon.
  it("cover every Replicate unit", () => {
    for (const specPath of list(LISTS[0]).filter(isReplicate)) {
      let siName;
      for (let at = specPath; at && siName === undefined;) {
        const unit = inRepo(at) ? readJson(path.join(REPO, at.slice(1))) : {};
        siName = unit.si_name;
        at = isReplicate(unit.base_spec || "") ? unit.base_spec : null;
      }
      const name = siName || path.basename(specPath, ".json");
      assert.ok(names.includes(name), specPath + ": " + name);
    }
  });
});
