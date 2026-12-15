"use strict";
// Spec lookup for the tests. PA mounts this mod before Replicate (priority 89 against
// Replicate's 100), so a path that both ship reads this repo's copy. Replicate's files
// are test/fixtures/replicate-0.5/: its JSON as Community Mods publishes version 0.5
// (BotWhan/com.pa.replicate at 53cd4c8).
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("./commands.js");

const REPLICATE = path.join(REPO, "test", "fixtures", "replicate-0.5");

const file = (root, specPath) => path.join(root, specPath.replace(/^\//, ""));
const readJson = (at) => JSON.parse(fs.readFileSync(at, "utf8"));

const inRepo = (specPath) => fs.existsSync(file(REPO, specPath));
const inReplicate = (specPath) => fs.existsSync(file(REPLICATE, specPath));
const exists = (specPath) => inRepo(specPath) || inReplicate(specPath);

// The file the game reads for a path: this mod's, then Replicate's.
function spec(specPath) {
  if (inRepo(specPath)) {
    return readJson(file(REPO, specPath));
  }
  if (inReplicate(specPath)) {
    return readJson(file(REPLICATE, specPath));
  }
  throw new Error("no file " + specPath + " in this mod or in Replicate");
}

// Replicate's own copy of a path, whether or not this mod ships one.
const replicateSpec = (specPath) => readJson(file(REPLICATE, specPath));

// A key's value as the game resolves it: the nearest file in the base_spec chain that
// declares it. Stops at the first base-game file, which neither mod ships.
function resolved(specPath, key) {
  for (let at = specPath; at && exists(at);) {
    const unit = spec(at);
    if (unit[key] !== undefined) {
      return unit[key];
    }
    at = unit.base_spec;
  }
  return undefined;
}

module.exports = {
  exists: exists,
  inRepo: inRepo,
  replicateSpec: replicateSpec,
  resolved: resolved,
  spec: spec,
};
