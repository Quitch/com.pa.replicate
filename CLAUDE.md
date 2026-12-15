# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Replicate is a server mod for Planetary Annihilation: TITANS that adds a small faction.
This repository is Quitch's fork of [BotWhan/com.pa.replicate](https://github.com/BotWhan/com.pa.replicate),
the mod by Bot, Taiga, and Bill. The fork is developed on its own: pull requests go to
this repository's `develop`, never to the original. `gh` is pinned to the fork
(`gh repo set-default`); check it before `gh pr create` in a new clone, because the
default for a fork is the parent repository.

PA loads the mod's files directly. There is no build step. The Node tooling in
`scripts/` and `test/` is for development only and does not ship.

The base game install (a `media` folder under Steam's `.../Planetary Annihilation
Titans/`) is not part of this repo. If it is set up as an additional workspace root, its
own `CLAUDE.md` identifies it. Treat it as read-only reference. A runtime path `/pa/x`
may be stored there as `pa_ex1/x` or `pa/x`; TITANS loads the `pa_ex1` copy where there
is one.

## Layout

- `modinfo.json`: context `server`. Three scenes load a script each: `shared_build`,
  `icon_atlas`, and `live_game_build_bar`.
- `pa/units/addon/`: the faction's units. Every one carries `UNITTYPE_Custom5` where a
  base-game unit carries `UNITTYPE_Custom58`, and the faction's builders build
  `Custom5` units only, so neither side can build the other's units.
  - `factory_1/`: the factory. It needs a metal spot, produces metal and energy, and
    builds Grugs and Combat Grugs. It is the faction's only economy structure. From
    the moment it is complete it repeats a Grug order of its own.
  - `factory_1_ai/`: the AI's factory. It is `factory_1` without the repeating Grug
    order, and it has no build bar slot: only the AI builds it. `docs/ai.md` says why.
    It is a whole copy, not a `base_spec` child, so change it with `factory_1`:
    `test/units.test.js` fails if the two differ in anything else.
  - `r_grug/`: the Grug, an amphibious bot that fights and builds every structure.
  - `r_grug_combat/`: the Combat Grug, the AI's army unit. It is the Grug (`base_spec`)
    without `UNITTYPE_Fabber` and `UNITTYPE_Construction`. It has no build bar slot on
    purpose: only the AI builds it.
  - `r_turret_1/`, `r_air_defense/`, `r_radar/`, `r_artillery/`, `r_teleporter/`,
    `r_umbrella/`, `r_mine/`, `r_wall/`: structures. Each is the base game's unit file
    with `Custom5` in its unit types and, except `r_artillery`, an `si_name`.
    `r_teleporter` and `r_umbrella` also change cost and health, and `r_radar` sees mines
    within 200. They use the base game's models, weapons, and effects by path.
  - `extra/`: the commander's weapon, ammo, and build arm.
- `pa/units/commanders/replicate_commander_1/`: the commander. Its
  `ai_metal_extractor_names` tells the AI that the factory is the faction's metal
  extractor.
- `pa/ai/`: the AI's files for the faction: a unit map, fabber builds, and factory
  builds, in files and folders named `replicate`. `scripts/derive-ai.js` writes every
  one of them from the base game's AI files and Penchant AI's mine entries, so do not
  edit one by hand: change the script. [`docs/ai.md`](docs/ai.md) explains the design
  and each edit; read it before touching the AI. There are no platoon files: the base
  game's land platoons take Combat Grugs.
- `pa/units/unit_list.json`, `pa/units/commanders/commander_list.json`: the base game's
  registries with the faction's units added. PA has no way to append to a registry, so
  these are whole copies and they go stale when a game patch adds a unit. Compare them
  with the install's `pa_ex1/units/unit_list.json` and
  `pa/units/commanders/commander_list.json` after each patch. A unit that only the labs
  branch has is added too: without its line nobody can build it on the labs build with
  the mod on, and on the public build the line only logs a missing unit file.
  `test/registries.test.js` names those units in `LABS_ONLY`.
- `ui/mods/pa.mla.unit.replicate/`: the scene scripts, in one folder for each scene:
  `shared_build/build_bar.js`, `icon_atlas/icons.js`, and
  `live_game_build_bar/tabs.js`. The directory keeps the
  release identifier on both branches; `modinfo.json`'s scene URLs name it.
- `ui/main/atlas/icon_atlas/img/strategic_icons/`: one `icon_si_<si_name>.png` for each
  unit.
- `icon.png`: the mod's icon in Community Mods. `modinfo.json` points at the original
  repository's copy.

## Unit files

- A unit inherits through `base_spec`. Objects merge key by key; an array or a scalar
  in the unit replaces the base's value whole. A unit that changes one entry of
  `unit_types`, `tools`, or `recon.observer.items` must list every entry it keeps.
- The build bar shows a unit only if `shared_build/build_bar.js` gives it a tab, row,
  and column. A unit a builder can build but that has no slot is invisible to players.
- The build bar keeps one unit for each tab, row, and column, for every faction
  together. The faction's units therefore have tabs of their own (`grug`, `build`,
  `gruglike`) and must never take a slot in one of the game's tabs: the base-game unit
  in that slot would vanish from every player's build bar. The build bar labels only
  the tabs it knows, so `live_game_build_bar/tabs.js` adds the faction's three with
  their labels.
- A unit's strategic icon is `icon_si_<si_name>.png`, and `si_name` defaults to the
  unit file's name. `icon_atlas/icons.js` must list the name.

## Commands

```sh
npm ci --ignore-scripts # install the pinned tooling
npm run verify          # lint, format check, tests: the check to run before a PR
npm run lint:js         # ESLint: ES5 and Chrome 40 rules for ui/**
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
from, and is skipped otherwise. `test/registries.test.js` compares the unit and
commander lists with the installed game's, and is skipped without an install.

CI (`.github/workflows/ci.yml`) runs lint, the format check, and the tests on pull
requests and on pushes to `develop` and `main`.

## JavaScript

Shipped scripts under `ui/**` must run on Chromium 40 (Coherent UI) as well as CEF: ES5
plus the features `eslint.config.mjs` lists. No `let`, arrow functions, template
literals, or `class`; a parse error takes out the whole script. `_` (lodash 3), `ko`,
`$`, `model`, and `Build` are globals. Tooling under `scripts/` and `test/` is Node and
may use current syntax.

Each script is one function, called at once, whose body is a `try`. Its `catch` logs
`"Replicate: "` and the error with `console.error`, so a failure names the mod and does
not stop the scene's other scripts. A script leaves no global behind: every mod's
scripts for a scene share one scope with the game's. `test/ui.test.js` runs each script
against stand-ins for the scene's globals.

## Testing in game

Nothing here runs without PA. Verify a change to `pa/**`, `ui/**`, or `modinfo.json` by
loading PA with the mod enabled and playing a skirmish, and say in the commit message
what was observed. This checkout is the live `-dev` mod folder when it sits in PA's
`server_mods` directory.

## Known problems

- A factory on a deep-water metal spot is visible and produces, but each Grug it builds
  stops at the factory's edge, just under the surface, and the next ones pile up on the
  same point (seen at 4 of 5 water sites on Pacific, build 124751). A site close to the
  shore worked. A second `model` entry for `WL_WaterSurface` changed nothing. Not fixed.

## Release flow

Work happens on `develop`, the default branch. `main` carries releases, tagged
`vX.Y.Z`. `main` is `develop`'s tree with these differences, and no others:

- `pa/**/*.json` is minified. Only the whitespace between tokens is removed.
- `modinfo.json` has the identifier `pa.mla.unit.replicate` and the display name
  `Replicate`. `develop` has `pa.mla.unit.replicate-dev` and `Replicate DEV`, so a dev
  build installs beside the released mod, and Community Mods does not disable the
  folder copy for sharing a published identifier. Do not "fix" that difference.
- `.prettierignore` also lists `pa/**/*.json`.

`.gitattributes` export-ignores the tooling, so a release archive holds only what a
player needs. Add any new dev-only file to that list.

`npm run release:main` (`scripts/release-main.js`) builds every `main` commit from
`develop`. Never merge between the two branches by hand, and never check `main` out in
the live mod folder. To release:

1. On `develop`, a "Prep for release" commit sets `version`, `date`, and `build` (the PA
   build tested against) in `modinfo.json`, and retitles `## Unreleased` in
   `CHANGELOG.md` as `## vX.Y.Z - YYYY-MM-DD`. Versions are `<major>.<minor>.<patch>`.
   `main` is at the original's `0.5`, which the script reads as `0.5.0`. Push it.
2. Run `npm run release:main`. It reads `develop` and `main` from git, not the working
   tree, and stops unless both match `origin`, the CHANGELOG heading matches
   `modinfo.json`, the version is higher than `main`'s, and the tag is unused. It
   commits the new tree with `origin/main` and `develop` as parents, runs Prettier and
   `node --test` on it in a temporary worktree, and moves local `main`. It pushes
   nothing.
3. Run `git push origin main`, then the `gh release create` command the script prints.
   That command opens a discussion in the Announcements category.

Community Mods publishes the original repository, not this fork. Pushing `main` here
ships nothing to players until the fork has its own Community Mods entry.

## Changelog

`CHANGELOG.md` is for players. A change they can see in game gets one line under
`## Unreleased`, added at the bottom of that section. Tooling, tests, and documentation
get no entry.

## Licence

MIT. `LICENSE` carries the original's copyright line (2024 BotWhan) and this fork's
(2026 Quitch); the MIT licence requires the original notice in every copy, so keep both.
`THIRD-PARTY-NOTICES.md` ships with the mod as well. It lists the files made from the
base game's files and from Penchant AI's, with Penchant AI's copyright line and licence
text. Change it with any change to where those files come from.
