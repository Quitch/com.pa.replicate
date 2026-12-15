"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { REPO } = require("../scripts/lib/commands.js");

const modinfo = JSON.parse(
  fs.readFileSync(path.join(REPO, "modinfo.json"), "utf8")
);
const scriptPath = (scene) => {
  assert.equal(modinfo.scenes[scene].length, 1);
  return modinfo.scenes[scene][0].replace(/^coui:\/\//, "");
};

// Runs a scene's script with the globals the scene would give it, and returns them
// with what the script sent to console.error.
function run(scene, globals) {
  const errors = [];
  const sandbox = {
    ...globals,
    console: { error: (message) => errors.push(message) },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(REPO, scriptPath(scene)), "utf8"),
    sandbox
  );
  return { sandbox, errors };
}

// A Knockout observable, as far as the scripts use one.
function observable(initial) {
  let value = initial;
  return function (next) {
    if (arguments.length) {
      value = next;
    }
    return value;
  };
}

describe("scene scripts", () => {
  it("are the files modinfo.json names", () => {
    for (const scene of Object.keys(modinfo.scenes)) {
      assert.ok(fs.existsSync(path.join(REPO, scriptPath(scene))), scene);
    }
  });

  it("leave no global behind", () => {
    const icons = run("icon_atlas", {
      model: { strategicIcons: observable([]) },
    });
    assert.deepEqual(Object.keys(icons.sandbox).sort(), ["console", "model"]);
    const tabs = run("live_game_build_bar", {
      model: { BuildSet: { tabsTemplate: [] } },
    });
    assert.deepEqual(Object.keys(tabs.sandbox).sort(), ["console", "model"]);
    const build = run("shared_build", {
      _: { assign: Object.assign },
      Build: { HotkeyModel: { SpecIdToGridMap: {} } },
    });
    assert.deepEqual(Object.keys(build.sandbox).sort(), [
      "Build",
      "_",
      "console",
    ]);
  });
});

describe("icon_atlas script", () => {
  it("adds the faction's icons after the game's", () => {
    const model = { strategicIcons: observable(["commander", "tank"]) };
    const { errors } = run("icon_atlas", { model });
    assert.deepEqual(errors, []);
    const icons = model.strategicIcons();
    assert.deepEqual(icons.slice(0, 2), ["commander", "tank"]);
    assert.ok(icons.includes("r_grug"));
    assert.equal(new Set(icons).size, icons.length);
  });

  it("reports a failure under the mod's name and does not throw", () => {
    const { errors } = run("icon_atlas", { model: {} });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /^Replicate: /);
  });
});

// The tabs of the game's build bar: BuildSet.tabsTemplate in
// ui/main/game/live_game/live_game_build_bar.js.
const GAME_TABS = [
  "factory",
  "combat",
  "utility",
  "vehicle",
  "bot",
  "air",
  "sea",
  "orbital",
  "orbital_structure",
  "ammo",
];

describe("shared_build script", () => {
  const stock = "/pa/units/land/land_mine/land_mine.json";

  it("adds the faction's build bar slots to the game's", () => {
    const map = { [stock]: ["utility", 0, { row: 0, column: 0 }] };
    const { errors } = run("shared_build", {
      _: { assign: Object.assign },
      Build: { HotkeyModel: { SpecIdToGridMap: map } },
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(map[stock], ["utility", 0, { row: 0, column: 0 }]);
    const added = Object.keys(map).filter((specId) => specId !== stock);
    assert.ok(added.length);
    const taken = new Set();
    for (const specId of added) {
      assert.ok(fs.existsSync(path.join(REPO, specId.slice(1))), specId);
      const [tab, index, slot] = map[specId];
      // The build bar keeps one unit for each tab, row, and column. A Replicate unit
      // in one of the game's tabs would take the slot of the base-game unit there,
      // for every player.
      assert.ok(!GAME_TABS.includes(tab), specId + ": " + tab);
      assert.equal(index, 0, specId);
      assert.deepEqual(Object.keys(slot).sort(), ["column", "row"], specId);
      assert.ok(slot.row >= 0 && slot.row < 3, specId);
      assert.ok(slot.column >= 0 && slot.column <= 6, specId);
      const place = [tab, slot.row, slot.column].join();
      assert.ok(!taken.has(place), specId + " shares " + place);
      taken.add(place);
    }
  });

  it("reports a failure under the mod's name and does not throw", () => {
    const { errors } = run("shared_build", {
      _: { assign: Object.assign },
      Build: {},
    });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /^Replicate: /);
  });
});

describe("live_game_build_bar script", () => {
  const template = () => GAME_TABS.map((tab) => [tab, "!LOC:" + tab]);
  const buildTabs = () => {
    const map = {};
    run("shared_build", {
      _: { assign: Object.assign },
      Build: { HotkeyModel: { SpecIdToGridMap: map } },
    });
    return [...new Set(Object.values(map).map(([tab]) => tab))];
  };

  // A tab the build bar does not know gets no label.
  it("labels every tab the build map uses, after the game's tabs", () => {
    const model = { BuildSet: { tabsTemplate: template() } };
    const { errors } = run("live_game_build_bar", { model });
    assert.deepEqual(errors, []);
    const tabs = model.BuildSet.tabsTemplate;
    assert.deepEqual(tabs.slice(0, GAME_TABS.length), template());
    const added = tabs.slice(GAME_TABS.length);
    assert.deepEqual(added.map(([tab]) => tab).sort(), buildTabs().sort());
    for (const [tab, label] of added) {
      assert.match(label, /^!LOC:\w+$/, tab);
    }
  });

  it("reports a failure under the mod's name and does not throw", () => {
    const { errors } = run("live_game_build_bar", { model: {} });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /^Replicate: /);
  });
});
