"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO } = require("../scripts/lib/commands.js");
const {
  changelogSection,
  compareVersions,
  isMinifiedOnMain,
  minifyJson,
  releaseHeading,
  releaseModinfo,
  releasePrettierIgnore,
} = require("../scripts/lib/release.js");

const read = (file) => fs.readFileSync(path.join(REPO, file), "utf8");

// The files release-main.js minifies, chosen by the same rule.
function listMinified(dir) {
  const out = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      out.push(...listMinified(full));
    } else if (
      isMinifiedOnMain(path.relative(REPO, full).split(path.sep).join("/"))
    ) {
      out.push(full);
    }
  }
  return out;
}

const CHANGELOG =
  "# CHANGELOG\n\n## v1.1.0 - 2026-12-20\n\n- One\n- Two\n\n## v1.0.0 - 2026-12-14\n\n- Old\n";

const DEVELOP_MODINFO =
  '{\n  "identifier": "com.pa.quitch.replicate-ai-dev",\n  "display_name": "Replicate AI DEV",\n  "icon": "https://raw.githubusercontent.com/Quitch/com.pa.replicate/develop/images/icon.png",\n  "version": "1.1.0",\n  "priority": 100\n}\n';

describe("releaseHeading", () => {
  it("reads the first heading's version and date", () => {
    assert.deepEqual(releaseHeading(CHANGELOG), {
      version: "1.1.0",
      date: "2026-12-20",
    });
  });

  it("refuses an Unreleased first heading", () => {
    assert.throws(
      () => releaseHeading("# CHANGELOG\n\n## Unreleased\n\n## v1.0.0 - x\n"),
      /"## Unreleased", not ## v<version> - <date>/
    );
  });

  it("refuses a version part with a leading zero", () => {
    assert.throws(
      () => releaseHeading("# CHANGELOG\n\n## v1.1.00 - 2026-12-20\n"),
      /version "1\.1\.00", not <major>\.<minor>\.<patch> with no leading zeros/
    );
  });

  it("refuses a version that is not three parts", () => {
    assert.throws(
      () => releaseHeading("# CHANGELOG\n\n## v1.1 - 2026-12-20\n"),
      /version "1\.1", not <major>\.<minor>\.<patch>/
    );
  });

  it("refuses a changelog with no heading", () => {
    assert.throws(() => releaseHeading("# CHANGELOG\n"), /no ## heading/);
  });
});

describe("compareVersions", () => {
  it("orders by major, then minor, then patch, as numbers", () => {
    assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
    assert.ok(compareVersions("1.1.0", "1.0.0") > 0);
    assert.ok(compareVersions("1.0.1", "1.0.0") > 0);
    assert.ok(compareVersions("0.9.1", "1.0.0") < 0);
    assert.ok(compareVersions("1.10.0", "1.9.0") > 0);
    assert.ok(compareVersions("2.0.0", "1.99.99") > 0);
  });

  it("reads a main version with no patch part as patch 0", () => {
    assert.equal(compareVersions("0.5.0", "0.5"), 0);
    assert.ok(compareVersions("0.5.1", "0.5") > 0);
    assert.ok(compareVersions("1.0.0", "0.5") > 0);
    assert.ok(compareVersions("0.4.9", "0.5") < 0);
  });

  it("refuses a release version with no patch part", () => {
    assert.throws(
      () => compareVersions("0.6", "0.5"),
      /the release version "0\.6" is not <major>\.<minor>\.<patch>/
    );
  });

  it("refuses a main version that is not a version", () => {
    assert.throws(
      () => compareVersions("1.1.0", "1"),
      /main's version "1" is not <major>\.<minor>\.<patch>/
    );
    assert.throws(
      () => compareVersions("1.1.0", "1.0.00"),
      /main's version "1\.0\.00" is not <major>\.<minor>\.<patch>/
    );
    assert.throws(
      () => compareVersions("1.1.0", "1.05"),
      /main's version "1\.05" is not <major>\.<minor>\.<patch>/
    );
  });
});

describe("changelogSection", () => {
  it("returns the named section's body", () => {
    assert.equal(changelogSection(CHANGELOG, "1.1.0"), "- One\n- Two\n");
  });

  it("returns the last section up to the end of the file", () => {
    assert.equal(changelogSection(CHANGELOG, "1.0.0"), "- Old\n");
  });

  it("does not match a version that only shares a prefix", () => {
    assert.throws(
      () => changelogSection(CHANGELOG, "1.1"),
      /no ## v1\.1 heading/
    );
  });
});

describe("minifyJson", () => {
  it("removes whitespace between tokens only", () => {
    assert.equal(
      minifyJson('{\r\n  "a b": [ 1, "x\\" y" ],\n\t"c":\n {} }\n', "t"),
      '{"a b":[1,"x\\" y"],"c":{}}'
    );
  });

  it("keeps number literals as written", () => {
    assert.equal(
      minifyJson('{ "n": 1.0, "e": 1e3 }', "t"),
      '{"n":1.0,"e":1e3}'
    );
  });

  it("keeps a duplicate key rather than dropping one", () => {
    assert.equal(minifyJson('{ "a": 1, "a": 2 }', "t"), '{"a":1,"a":2}');
  });

  it("names the file it cannot parse, and keeps the parse error as the cause", () => {
    assert.throws(
      () => minifyJson("{ 'a': 1 }", "pa/x.json"),
      (error) =>
        /^pa\/x\.json: not valid JSON/.test(error.message) &&
        error.cause instanceof SyntaxError
    );
  });

  it("is lossless and idempotent over every file under pa/", () => {
    const files = listMinified(path.join(REPO, "pa"));
    assert.ok(files.length > 0);
    for (const file of files) {
      const label = path.relative(REPO, file);
      const text = fs.readFileSync(file, "utf8");
      const minified = minifyJson(text, label);
      assert.deepEqual(JSON.parse(minified), JSON.parse(text), label);
      assert.equal(minifyJson(minified, label), minified, label);
      assert.doesNotMatch(minified, /\n/, label);
    }
  });
});

describe("isMinifiedOnMain", () => {
  it("minifies JSON under pa/ only", () => {
    assert.ok(isMinifiedOnMain("pa/units/unit_list.json"));
    assert.ok(isMinifiedOnMain("pa/units/addon/r_grug/r_grug.json"));
    assert.ok(!isMinifiedOnMain("pa/units/addon/r_grug/r_grug.papa"));
    assert.ok(!isMinifiedOnMain("modinfo.json"));
    assert.ok(!isMinifiedOnMain("package.json"));
    assert.ok(
      !isMinifiedOnMain(
        "ui/mods/pa.mla.unit.replicate/shared_build/build_bar.js"
      )
    );
  });
});

describe("releaseModinfo", () => {
  it("drops the dev suffixes from the identifier and display name, points the icon at main, and changes nothing else", () => {
    const out = releaseModinfo(DEVELOP_MODINFO);
    assert.equal(
      out,
      DEVELOP_MODINFO.replace("replicate-ai-dev", "replicate-ai")
        .replace("Replicate AI DEV", "Replicate AI")
        .replace("/develop/images/", "/main/images/")
    );
  });

  const repoModinfo = read("modinfo.json");
  it(
    "keeps the layout of this repo's modinfo.json",
    { skip: !/-dev"/.test(repoModinfo) && "main's own modinfo.json" },
    () => {
      const out = releaseModinfo(repoModinfo);
      const beforeLines = repoModinfo.split("\n");
      const changed = out
        .split("\n")
        .filter((line, i) => line !== beforeLines[i]);
      assert.equal(out.split("\n").length, beforeLines.length);
      assert.equal(changed.length, 3);
    }
  );

  it("refuses a develop without the dev suffixes", () => {
    assert.throws(
      () =>
        releaseModinfo(
          DEVELOP_MODINFO.replace("replicate-ai-dev", "replicate-ai")
        ),
      /identifier is "com.pa.quitch.replicate-ai"; it should end with "-dev"/
    );
    assert.throws(
      () => releaseModinfo(DEVELOP_MODINFO.replace("AI DEV", "AI")),
      /display_name is "Replicate AI"; it should end with " DEV"/
    );
  });

  it("refuses an icon that is not develop's copy", () => {
    assert.throws(
      () =>
        releaseModinfo(
          DEVELOP_MODINFO.replace("/develop/images/", "/main/images/")
        ),
      /icon is ".*\/main\/images\/icon\.png"; it should start with ".*\/com\.pa\.replicate\/develop\/"/
    );
    assert.throws(
      () => releaseModinfo(DEVELOP_MODINFO.replace(/ {2}"icon".*\n/, "")),
      /icon is undefined; it should start with/
    );
  });

  it("refuses a modinfo.json with the key twice", () => {
    assert.throws(
      () =>
        releaseModinfo(
          DEVELOP_MODINFO.replace(
            '"version"',
            '"display_name": "x DEV",\n  "version"'
          )
        ),
      /modinfo.json display_name: expected one match, found 2/
    );
  });
});

describe("releasePrettierIgnore", () => {
  it("adds pa/**/*.json once", () => {
    const once = releasePrettierIgnore("node_modules\npackage-lock.json");
    assert.match(
      once,
      /^package-lock\.json\n\n# main only.*\npa\/\*\*\/\*\.json\n$/m
    );
    assert.equal(releasePrettierIgnore(once), once);
  });
});
