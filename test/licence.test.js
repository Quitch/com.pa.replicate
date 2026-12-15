"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("../scripts/lib/commands.js");

const read = (file) => fs.readFileSync(path.join(REPO, file), "utf8");

// Paths .gitattributes keeps out of release archives.
const exportIgnored = () =>
  read(".gitattributes")
    .split(/\r?\n/)
    .filter((line) => /\sexport-ignore(\s|$)/.test(line))
    .map((line) => line.split(/\s+/)[0]);

describe("licence", () => {
  // The MIT licence requires the original's copyright line and the permission notice
  // in every copy.
  it("keeps the original's copyright line, and adds the fork's after it", () => {
    const lines = read("LICENSE").split(/\r?\n/);
    assert.equal(lines[0], "MIT License");
    assert.deepEqual(
      lines.filter((line) => line.startsWith("Copyright")),
      ["Copyright (c) 2024 BotWhan", "Copyright (c) 2026 Quitch"]
    );
    assert.match(
      lines.join(" "),
      /The above copyright notice and this permission notice/
    );
  });

  it("ships in a release archive", () => {
    assert.ok(!exportIgnored().includes("LICENSE"));
  });
});

describe("third-party notices", () => {
  const notices = read("THIRD-PARTY-NOTICES.md");

  it("ship in a release archive", () => {
    assert.ok(!exportIgnored().includes("THIRD-PARTY-NOTICES.md"));
  });

  // Penchant AI's MIT licence requires its copyright line and permission notice with
  // every copy of the entries taken from it.
  it("carry Penchant AI's copyright line and licence for the mine entries", () => {
    assert.match(notices, /pa\/ai\/fabber_builds\/replicate\/minelayer\.json/);
    assert.match(notices, /^Copyright \(c\) 2017 Quitch$/m);
    assert.match(
      notices.replace(/\s+/g, " "),
      /The above copyright notice and this permission notice shall be included/
    );
  });
});
