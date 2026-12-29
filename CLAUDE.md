# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Replicate AI is a server mod for Planetary Annihilation: TITANS that lets the AI play the
Replicate faction. The faction is the Replicate mod by Bot, Taiga, and Bill
([BotWhan/com.pa.replicate](https://github.com/BotWhan/com.pa.replicate), identifier
`pa.mla.unit.replicate`), and this mod depends on it: `modinfo.json` lists it in
`dependencies`, so Community Mods installs and enables it with this one. This mod adds
the AI's files and only the units and keys the AI needs. Everything a player sees of the
faction comes from Replicate.

This repository began as Quitch's fork of BotWhan/com.pa.replicate. It is developed on its
own: pull requests go to this repository's `develop`, never to the original. `gh` is
pinned to the fork (`gh repo set-default`); check it before `gh pr create` in a new
clone, because the default for a fork is the parent repository.

PA loads the mod's files directly. There is no build step. The Node tooling in
`scripts/` and `test/` is for development only and does not ship.

The base game install (a `media` folder under Steam's `.../Planetary Annihilation
Titans/`) is not part of this repo. If it is set up as an additional workspace root, its
own `CLAUDE.md` identifies it. Treat it as read-only reference. A runtime path `/pa/x`
may be stored there as `pa_ex1/x` or `pa/x`; TITANS loads the `pa_ex1` copy where there
is one.

## Layout

- `modinfo.json`: context `server`, priority 100, `dependencies` naming Replicate and Mod Changelogs. It has
  no `scenes`: the mod ships no scripts.
- `pa/ai/`: the AI's files for the faction: a unit map, fabber builds, and factory
  builds, in files and folders named `replicate`. `scripts/derive-ai.js` writes every
  one of them from the base game's AI files, so do not edit one by hand: change the
  script. [`docs/ai.md`](docs/ai.md) explains the design and each edit; read it before
  touching the AI. There are no platoon files: the base game's land platoons take Combat
  Grugs.
- `pa/units/addon/r_grug_combat/`: the Combat Grug, the AI's army unit. It is
  Replicate's Grug (`base_spec`) without `UNITTYPE_Fabber` and `UNITTYPE_Construction`,
  and with the Grug's name and description, so players see a Grug.
  It also carries an `attachable` block and its own animation tree, which Replicate's
  Grug lacks or gets wrong (see `docs/ai.md`), and a capture effect (see "Unit files").
- `pa/units/addon/factory_1_ai/`: the AI's factory. It is Replicate's `factory_1`
  without the repeating Grug order, with an exit side (`rolloff_dirs`, see "Factory" in
  `docs/ai.md`), a capture effect, and the factory's name and description, so players see
  Replicate's factory. It is a whole copy, not a `base_spec` child, so
  `test/units.test.js` compares it with Replicate's file.
- `pa/units/unit_list.json`: the base game's unit list with this mod's two units added
  (see "Unit list").
- `test/fixtures/replicate-0.5/`: Replicate's JSON files exactly as Community Mods
  publishes version 0.5. The tests read Replicate's units from here. Prettier leaves the
  folder alone; never reformat it.

## Load order

Apart from the unit list, which Community Mods merges (see "Unit list"), this mod ships
no file at a path that Replicate ships. So the order in which the two mount does not
matter, and its priority is Replicate's, 100. Keep it so. Where two server mods ship one
path, the mod with the lower `priority` mounts first and wins, and other mods ship
copies of Replicate's files: Commander-Merger (priority 90, which Exiles and Bug Faction
depend on) ships Replicate's commander. `test/units.test.js` fails if the mod ships a
file at a path where Replicate ships JSON.

## Unit files

- A unit inherits through `base_spec`. Objects merge key by key; an array or a scalar
  in the unit replaces the base's value whole. A unit that changes one entry of
  `unit_types`, `tools`, or `recon.observer.items` must list every entry it keeps, and
  a child cannot remove a key its base has.
- A unit shows on the build bar only if a scene script gives it a slot. This mod has
  none, so its units are buildable but invisible to players: only the AI builds them.
- A unit's strategic icon is `icon_si_<si_name>.png`, and `si_name` defaults to the
  unit file's name. The mod ships no icons, so each of its units must resolve to a
  name that Replicate's icon_atlas script adds. `test/registries.test.js` checks it.
- From build 124753 each base-game unit has a capture effect, `events.captured`. The
  commanders get theirs from `base_commander`. Every other unit sets it in its own
  file, because no other base spec has one, so Replicate's other units have none. Each
  unit of this mod sets one by the size rule that most base-game units follow: the
  larger of `mesh_bounds` x and y over 20 for a structure, 30 for a mobile naval
  unit, or 10 otherwise, between 0.4 and 5.0, to two decimals, with
  `capture_fx_structure.pfx`, `capture_fx_naval.pfx`, or `capture_fx.pfx`. Some
  base-game units differ from the rule (orbital units, for one), so check the closest
  one before you size a new unit. `test/units.test.js` checks this mod's two units.

## Unit list

Community Mods merges the `unit_list.json` of every server mod that is on. Its setting
to stop the merge is a leftover with no control in its UI. The list holds the base
game's units and this mod's two, and none of Replicate's: Replicate's own list names
them. Community Mods names each unit in a mod's list from that mod's own files, so an
entry here for a unit of Replicate's would show its path, not its name, on Community
Mods' Units tab. PA has no way to append to a registry, so the list goes stale when a
game patch adds a unit. Compare it with the install's `pa_ex1/units/unit_list.json`
after each patch.

Replicate's own list is older than the game's, so with Replicate alone on, some base
game units cannot be built. The merge with this mod's list brings them back.

## Commands

```sh
npm ci --ignore-scripts # install the pinned tooling
npm run verify          # lint, format check, tests: the check to run before a PR
npm run lint:js         # ESLint
npm run format:write    # Prettier
npm test                # node --test
npm run derive:ai       # rewrite pa/ai/ from the game install (see docs/ai.md)
npm run derive:ai -- --check   # write nothing; fail if pa/ai/ differs
node --test --test-name-pattern="minifyJson"   # one suite or test by name
```

`npm test` parses every JSON file under `pa/` (the `minifyJson` suite). Run it after
every edit there: a malformed unit or AI file can crash the PA server without naming the
file. `test/ai.test.js` checks the AI files against the unit files: every unit-map key,
builder, and unit-type expression must name a Replicate unit. Its comparison with
`derive-ai.js` runs only while the game install is at the build the files were made
from, and is skipped otherwise. `test/registries.test.js` compares the unit list with
the installed game's, and is skipped without an install. `scripts/lib/specs.js` finds a
unit the way PA does: this repo's file first, then Replicate's in the fixture.

CI (`.github/workflows/ci.yml`) runs lint, the format check, and the tests on pull
requests and on pushes to `develop` and `main`.

## JavaScript

The mod ships no scripts. `eslint.config.mjs` keeps its ES5 and Chrome 40 rules for
`ui/**` in case it gains one: a shipped script must run on Chromium 40 (Coherent UI) as
well as CEF, with no `let`, arrow functions, template literals, or `class`. Tooling
under `scripts/` and `test/` is Node and may use current syntax.

## Testing in game

Nothing here runs without PA. Verify a change to `pa/**` or `modinfo.json` by loading
PA with this mod and Replicate enabled and playing a skirmish against or beside a
Replicate AI, and say in the commit message what was observed. This checkout is the
live `-dev` mod folder when it sits in PA's `server_mods` directory. Install Replicate
from Community Mods: enabling this mod there enables it as a dependency.

## Known problems

- A factory on a deep-water metal spot is visible and produces, but each Grug it builds
  stops at the factory's edge, just under the surface, and the next ones pile up on the
  same point (seen at 4 of 5 water sites on Pacific, build 124751). A site close to the
  shore worked. A second `model` entry for `WL_WaterSurface` changed nothing. Not fixed.

## Release flow

Work happens on `develop`, the default branch. `main` carries releases, tagged
`vX.Y.Z`. `main` is `develop`'s tree with these differences, and no others:

- `pa/**/*.json` is minified. Only the whitespace between tokens is removed.
- `modinfo.json` has the identifier `com.pa.quitch.replicate-ai` and the display name
  `Replicate AI`. `develop` has `com.pa.quitch.replicate-ai-dev` and `Replicate AI DEV`,
  so a dev build installs beside the released mod, and Community Mods does not disable
  the folder copy for sharing a published identifier. Do not "fix" that difference.
- `modinfo.json`'s `icon` is this repository's raw GitHub URL for `images/icon.png` on
  `main`. `develop` points at its own branch's copy.
- `.prettierignore` also lists `pa/**/*.json`.

`.gitattributes` export-ignores the tooling, so a release archive holds only what a
player needs. Add any new dev-only file to that list.

`npm run release:main` (`scripts/release-main.js`) builds every `main` commit from
`develop`. It takes `main`'s identifier and display name from `develop`'s, without the
`-dev` and ` DEV` suffixes, and changes the icon URL's branch from `develop` to
`main`. Never merge between the two branches by hand, and never check `main` out in
the live mod folder. To release:

1. On `develop`, a "Prep for release" commit sets `version`, `date`, and `build` (the PA
   build tested against) in `modinfo.json`, and retitles `## Unreleased` in
   `CHANGELOG.md` as `## vX.Y.Z - YYYY-MM-DD`. Versions are `<major>.<minor>.<patch>`.
   `main` still holds the original faction at `0.5`, which the script reads as `0.5.0`.
   Push it.
2. Run `npm run release:main`. It reads `develop` and `main` from git, not the working
   tree, and stops unless both match `origin`, the CHANGELOG heading matches
   `modinfo.json`, the version is higher than `main`'s, and the tag is unused. It
   commits the new tree with `origin/main` and `develop` as parents, runs Prettier and
   `node --test` on it in a temporary worktree, and moves local `main`. It pushes
   nothing.
3. Run `git push origin main`, then the `gh release create` command the script prints.
   That command opens a discussion in the Announcements category.

Pushing `main` ships nothing to players until the mod has its own Community Mods entry.

## Changelog

`CHANGELOG.md` is for players. A change they can see in game gets one line under
`## Unreleased`, added at the bottom of that section. Tooling, tests, and documentation
get no entry.

## Licence

MIT. `LICENSE` carries the original's copyright line (2024 BotWhan) and this fork's
(2026 Quitch); the MIT licence requires the original notice in every copy, and the
Combat Grug and the AI factory are made from Replicate's files, so keep
both. `THIRD-PARTY-NOTICES.md` ships with the mod as well. It lists the files made from
the base game's files. Change it with any change to where those files come from.
