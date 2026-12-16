"use strict";
// The text edits behind scripts/release-main.js, as pure functions so the tests cover
// everything that decides what main ships.
const { isDeepStrictEqual } = require("node:util");

// A version part has no leading zero, so `1.2.00` cannot pass as `1.2.0`.
const PART = "(0|[1-9]\\d*)";
const VERSION = new RegExp("^" + PART + "\\." + PART + "\\." + PART + "$");
// The releases this fork started from are numbered <major>.<minor>: main is at 0.5
// until the fork's first release. Only main's version may be written that way.
const UPSTREAM_VERSION = new RegExp("^" + PART + "\\." + PART + "$");
const VERSION_HEADING = /^## v(\S+) - (\d{4}-\d{2}-\d{2})\s*$/;

function releaseHeading(changelog) {
  const heading = changelog
    .split(/\r?\n/)
    .find((line) => line.startsWith("## "));
  if (!heading) {
    throw new Error("CHANGELOG.md has no ## heading");
  }
  const match = VERSION_HEADING.exec(heading);
  if (!match) {
    throw new Error(
      "CHANGELOG.md's first heading is " +
        JSON.stringify(heading) +
        ", not ## v<version> - <date>; retitle it before releasing"
    );
  }
  if (!VERSION.test(match[1])) {
    throw new Error(
      "CHANGELOG.md's first heading has version " +
        JSON.stringify(match[1]) +
        ", not <major>.<minor>.<patch> with no leading zeros"
    );
  }
  return { version: match[1], date: match[2] };
}

function versionParts(version, label, allowNoPatch) {
  const match = VERSION.exec(version);
  if (match) {
    return match.slice(1).map(Number);
  }
  const upstream = allowNoPatch && UPSTREAM_VERSION.exec(version);
  if (upstream) {
    return upstream.slice(1).map(Number).concat(0);
  }
  throw new Error(
    label +
      " version " +
      JSON.stringify(version) +
      " is not <major>.<minor>.<patch>"
  );
}

// Negative, zero, or positive as the release version is lower than, equal to, or
// higher than main's. A main version with no patch part counts as patch 0.
function compareVersions(release, main) {
  const a = versionParts(release, "the release");
  const b = versionParts(main, "main's", true);
  const at = a.findIndex((part, i) => part !== b[i]);
  return at === -1 ? 0 : a[at] - b[at];
}

function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) =>
    line.startsWith("## v" + version + " ")
  );
  if (start === -1) {
    throw new Error("CHANGELOG.md has no ## v" + version + " heading");
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end === -1 ? rest : rest.slice(0, end)).join("\n").trim() + "\n";
}

// Replaces one top-level string value in place, so the file keeps Prettier's layout.
function setModinfoString(text, key, value) {
  const pattern = new RegExp('^( *"' + key + '": *)"[^"]*"', "m");
  const matches = text.match(new RegExp(pattern.source, "gm"));
  if (!matches || matches.length !== 1) {
    throw new Error(
      "modinfo.json " +
        key +
        ": expected one match, found " +
        (matches ? matches.length : 0)
    );
  }
  return text.replace(pattern, (_, prefix) => prefix + JSON.stringify(value));
}

// develop's identifier and display name carry these; main's are the same without them.
const DEV_SUFFIXES = { identifier: "-dev", display_name: " DEV" };
// The mod icon is served from the repository, so each branch points at its own copy.
const ICON_BASE = "https://raw.githubusercontent.com/Quitch/com.pa.replicate/";
const DEVELOP_ICON_BASE = ICON_BASE + "develop/";
const MAIN_ICON_BASE = ICON_BASE + "main/";
const MAIN_PRETTIER_IGNORE =
  "\n# main only, added by scripts/release-main.js: pa/**/*.json is minified there.\npa/**/*.json\n";

const isMinifiedOnMain = (relative) =>
  relative.startsWith("pa/") && relative.toLowerCase().endsWith(".json");

// Removes the whitespace between JSON tokens and nothing else. A JSON.parse /
// JSON.stringify round trip would also rewrite number literals (`1.0` -> `1`) and drop
// duplicate keys.
function minifyJson(text, label) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(label + ": not valid JSON: " + error.message, {
      cause: error,
    });
  }
  const minified = text.replace(/"(?:[^"\\]|\\.)*"|[ \t\n\r]+/g, (token) =>
    token.startsWith('"') ? token : ""
  );
  if (!isDeepStrictEqual(JSON.parse(minified), parsed)) {
    throw new Error(label + ": minified JSON does not parse to the same value");
  }
  return minified;
}

// main's identifier and display name are develop's without the dev suffixes, and its
// icon is the copy on main. They are not read from main, which held the original
// faction's identity before this mod's first release.
function releaseModinfo(developText) {
  const develop = JSON.parse(developText);
  let out = developText;
  for (const [key, suffix] of Object.entries(DEV_SUFFIXES)) {
    const value = develop[key];
    if (typeof value !== "string" || !value.endsWith(suffix)) {
      throw new Error(
        "develop's modinfo.json " +
          key +
          " is " +
          JSON.stringify(value) +
          "; it should end with " +
          JSON.stringify(suffix)
      );
    }
    out = setModinfoString(out, key, value.slice(0, -suffix.length));
  }
  const icon = develop.icon;
  if (typeof icon !== "string" || !icon.startsWith(DEVELOP_ICON_BASE)) {
    throw new Error(
      "develop's modinfo.json icon is " +
        JSON.stringify(icon) +
        "; it should start with " +
        JSON.stringify(DEVELOP_ICON_BASE)
    );
  }
  return setModinfoString(
    out,
    "icon",
    MAIN_ICON_BASE + icon.slice(DEVELOP_ICON_BASE.length)
  );
}

function releasePrettierIgnore(developText) {
  if (/^pa\/\*\*\/\*\.json$/m.test(developText)) {
    return developText;
  }
  return developText.trimEnd() + "\n" + MAIN_PRETTIER_IGNORE;
}

module.exports = {
  changelogSection: changelogSection,
  compareVersions: compareVersions,
  isMinifiedOnMain: isMinifiedOnMain,
  minifyJson: minifyJson,
  releaseHeading: releaseHeading,
  releaseModinfo: releaseModinfo,
  releasePrettierIgnore: releasePrettierIgnore,
};
