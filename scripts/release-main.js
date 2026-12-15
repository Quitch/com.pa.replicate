"use strict";
// npm run release:main [-- --drop-main-commits=<sha>[,<sha>]]
// Builds the next main commit from develop's committed tree (every pa/**/*.json
// minified, main's identifier and display name in modinfo.json, and pa/**/*.json in
// .prettierignore), checks it, and moves the local main branch to it. Pushes nothing,
// and never reads or writes the working tree, which is the live -dev mod folder.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  REPO,
  git,
  gitRaw,
  revParse,
  runNode,
  tagExists,
} = require("./lib/commands.js");
const {
  changelogSection,
  compareVersions,
  isMinifiedOnMain,
  minifyJson,
  releaseHeading,
  releaseModinfo,
  releasePrettierIgnore,
} = require("./lib/release.js");

const DEVELOP = "refs/heads/develop";
const ORIGIN_DEVELOP = "refs/remotes/origin/develop";
const MAIN = "refs/heads/main";
const ORIGIN_MAIN = "refs/remotes/origin/main";
const DROP_FLAG = "--drop-main-commits";

const show = (commit, file) => git(["cat-file", "blob", commit + ":" + file]);
const short = (commit) => commit.slice(0, 8);
const oneline = (shas) => git(["log", "--no-walk", "--oneline", ...shas]);

function droppedCommits(argv) {
  const dropped = [];
  for (const arg of argv) {
    if (!arg.startsWith(DROP_FLAG + "=")) {
      throw new Error(
        "unknown argument " +
          JSON.stringify(arg) +
          "; the only option is " +
          DROP_FLAG +
          "=<sha>[,<sha>]"
      );
    }
    for (const ref of arg.slice(DROP_FLAG.length + 1).split(",")) {
      const sha = ref && revParse(ref);
      if (!sha) {
        throw new Error(
          DROP_FLAG + ": " + JSON.stringify(ref) + " is not a commit"
        );
      }
      dropped.push(sha);
    }
  }
  return dropped;
}

// main is rebuilt from develop alone, so a commit made straight to main since its
// last release tag is lost unless develop has the same patch.
function checkMainOnlyCommits(develop, originMain, dropped) {
  const lastTag = gitRaw(
    ["describe", "--tags", "--abbrev=0", "--match", "v[0-9]*", originMain],
    { allowFailure: true }
  );
  const since =
    lastTag.status === 0 ? ["^" + String(lastTag.stdout).trim()] : [];
  const mainOnly = git([
    "rev-list",
    "--no-merges",
    "--cherry-pick",
    "--right-only",
    develop + "..." + originMain,
    ...since,
  ]);
  const shas = mainOnly ? mainOnly.split("\n") : [];
  const stray = dropped.filter((sha) => !shas.includes(sha));
  if (stray.length) {
    throw new Error(
      DROP_FLAG +
        " names " +
        stray.map(short).join(", ") +
        ", which main does not have since its last release, or which develop" +
        " already has"
    );
  }
  const kept = shas.filter((sha) => !dropped.includes(sha));
  if (kept.length) {
    throw new Error(
      "main has commits develop does not, which this release would drop:\n" +
        oneline(kept) +
        "\nCherry-pick each one to develop and push it, then run this again. Once a" +
        " change has reached develop another way, name its commit: " +
        DROP_FLAG +
        "=<sha>[,<sha>]. Do not merge main into develop: it would bring the" +
        " minified data with it."
    );
  }
  if (dropped.length) {
    console.warn(
      "\nrelease-main: dropping main-only commits:\n" + oneline(dropped)
    );
  }
}

function preflight(argv) {
  git(["fetch", "--tags", "origin"]);
  const dropped = droppedCommits(argv);

  const develop = revParse(DEVELOP);
  if (!develop) {
    throw new Error("there is no local develop branch");
  }
  if (develop !== revParse(ORIGIN_DEVELOP)) {
    throw new Error(
      "develop and origin/develop differ; push or pull develop first, so main is" +
        " built from the develop everyone has"
    );
  }
  const originMain = revParse(ORIGIN_MAIN);
  if (!originMain) {
    throw new Error("there is no origin/main");
  }
  const localMain = revParse(MAIN);
  if (localMain && localMain !== originMain) {
    throw new Error(
      "local main (" +
        short(localMain) +
        ") is not origin/main (" +
        short(originMain) +
        "); reset it to origin/main or delete it, then run this again"
    );
  }
  if (
    /^branch refs\/heads\/main$/m.test(git(["worktree", "list", "--porcelain"]))
  ) {
    throw new Error(
      "main is checked out in a worktree; switch that worktree away from main first"
    );
  }

  const changelog = show(develop, "CHANGELOG.md");
  const heading = releaseHeading(changelog);
  const tag = "v" + heading.version;
  const developModinfo = JSON.parse(show(develop, "modinfo.json"));
  if (developModinfo.version !== heading.version) {
    throw new Error(
      "develop's modinfo.json is version " +
        developModinfo.version +
        " but CHANGELOG.md's first heading is " +
        tag +
        "; commit the release prep to develop first"
    );
  }
  if (developModinfo.date !== heading.date) {
    throw new Error(
      "develop's modinfo.json is dated " +
        developModinfo.date +
        " but CHANGELOG.md's " +
        tag +
        " heading is dated " +
        heading.date +
        "; make them agree in the release prep"
    );
  }
  const mainModinfo = show(originMain, "modinfo.json");
  const mainVersion = JSON.parse(mainModinfo).version;
  const order = compareVersions(heading.version, mainVersion);
  if (order === 0) {
    throw new Error("main is already at " + tag);
  }
  if (order < 0) {
    throw new Error(
      tag +
        " is lower than main's version " +
        mainVersion +
        "; pick a higher version"
    );
  }
  const tagged = tagExists(tag);
  if (tagged) {
    throw new Error(
      tag + " is already tagged " + tagged + "; pick a new version"
    );
  }

  checkMainOnlyCommits(develop, originMain, dropped);

  return {
    changelog,
    develop,
    heading,
    localMain,
    mainModinfo,
    originMain,
    tag,
  };
}

function lsTree(commit) {
  const out = String(gitRaw(["ls-tree", "-r", "-z", commit]).stdout);
  return out
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const tab = record.indexOf("\t");
      const [mode, type, oid] = record.slice(0, tab).split(" ");
      return { mode, type, oid, path: record.slice(tab + 1) };
    });
}

function readBlobs(oids) {
  const out = gitRaw(["cat-file", "--batch"], {
    input: oids.join("\n") + "\n",
  }).stdout;
  const blobs = new Map();
  let at = 0;
  while (at < out.length) {
    const headerEnd = out.indexOf(10, at);
    const [oid, type, size] = out.toString("utf8", at, headerEnd).split(" ");
    if (type !== "blob") {
      throw new Error("expected a blob for " + oid + ", got " + type);
    }
    const start = headerEnd + 1;
    blobs.set(oid, out.toString("utf8", start, start + Number(size)));
    at = start + Number(size) + 1;
  }
  return blobs;
}

function buildMainTree(state, tmp) {
  const env = { GIT_INDEX_FILE: path.join(tmp, "index") };
  git(["read-tree", state.develop], { env });

  const entries = lsTree(state.develop).filter(
    (entry) => entry.type === "blob"
  );
  const edited = (entry) =>
    isMinifiedOnMain(entry.path) ||
    entry.path === "modinfo.json" ||
    entry.path === ".prettierignore";
  const blobs = readBlobs(entries.filter(edited).map((entry) => entry.oid));

  const writes = [];
  let minified = 0;
  for (const entry of entries) {
    if (isMinifiedOnMain(entry.path)) {
      writes.push({
        entry,
        text: minifyJson(blobs.get(entry.oid), entry.path),
      });
      minified++;
    } else if (entry.path === "modinfo.json") {
      writes.push({
        entry,
        text: releaseModinfo(blobs.get(entry.oid), state.mainModinfo),
      });
    } else if (entry.path === ".prettierignore") {
      writes.push({ entry, text: releasePrettierIgnore(blobs.get(entry.oid)) });
    }
  }
  if (!writes.some((write) => write.entry.path === ".prettierignore")) {
    throw new Error("develop has no .prettierignore to extend");
  }

  const files = writes.map((write, i) => {
    const file = path.join(tmp, "blob-" + i);
    fs.writeFileSync(file, write.text);
    return file;
  });
  const oids = git(["hash-object", "-w", "--no-filters", "--stdin-paths"], {
    input: files.join("\n") + "\n",
  }).split(/\r?\n/);
  const records = writes.map(
    (write, i) => write.entry.mode + " " + oids[i] + "\t" + write.entry.path
  );
  gitRaw(["update-index", "-z", "--index-info"], {
    env,
    input: records.join("\0") + "\0",
  });

  return { tree: git(["write-tree"], { env }), minified };
}

// Lint is left out: main's JavaScript is develop's, byte for byte.
function verifyMain(commit, tmp) {
  const dir = path.join(tmp, "main");
  git(["worktree", "add", "--detach", dir, commit]);
  try {
    runNode(
      [
        path.join(REPO, "node_modules", "prettier", "bin", "prettier.cjs"),
        "--check",
        ".",
      ],
      { cwd: dir }
    );
    runNode(["--test"], { cwd: dir });
  } finally {
    // Can fail with "Permission denied" while another process holds the folder; the
    // temporary directory is deleted anyway and `git worktree prune` in main() tidies up.
    gitRaw(["worktree", "remove", "--force", dir], { allowFailure: true });
  }
}

function main() {
  const state = preflight(process.argv.slice(2));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "replicate-main-"));
  try {
    const built = buildMainTree(state, tmp);
    if (built.tree === git(["rev-parse", state.originMain + "^{tree}"])) {
      throw new Error("main already has this tree; nothing to release");
    }
    const message =
      "Release " +
      state.tag +
      "\n\nBuilt by scripts/release-main.js from develop at " +
      short(state.develop) +
      ": pa/**/*.json\nminified, with main's identifier and display name.\n";
    const commit = git(
      [
        "commit-tree",
        built.tree,
        "-p",
        state.originMain,
        "-p",
        state.develop,
        "-F",
        "-",
      ],
      { input: message }
    );
    console.log(
      "\nrelease-main: built " +
        short(commit) +
        " (" +
        built.minified +
        " data files minified)"
    );

    verifyMain(commit, tmp);

    git([
      "update-ref",
      "-m",
      "release-main " + state.tag,
      MAIN,
      commit,
      state.localMain || "0".repeat(commit.length),
    ]);

    console.log("\nChanges to main outside pa/:");
    console.log(
      git([
        "diff",
        "--stat",
        state.originMain,
        commit,
        "--",
        ".",
        ":(exclude)pa",
      ])
    );

    const notes = path.join(
      os.tmpdir(),
      "replicate-" + state.tag + "-notes.md"
    );
    fs.writeFileSync(
      notes,
      changelogSection(state.changelog, state.heading.version)
    );
    console.log(
      "\nrelease-main: local main is now " +
        short(commit) +
        ". Nothing is pushed. To ship " +
        state.tag +
        ":\n\n  git push origin main\n  gh release create " +
        state.tag +
        " --target main --title " +
        state.tag +
        ' --notes-file "' +
        notes +
        '" --discussion-category Announcements\n'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    gitRaw(["worktree", "prune"], { allowFailure: true });
  }
}

try {
  main();
} catch (error) {
  console.error("\nrelease-main: " + error.message);
  process.exitCode = 1;
}
