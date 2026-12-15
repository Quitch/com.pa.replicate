# The Replicate AI

How the AI plays Replicate, where each of its files comes from, and how to remake them.

The faction is the Replicate mod's (`pa.mla.unit.replicate`), which this mod depends on. This mod ships the AI's files and two units only the AI builds (the Combat Grug and the AI's factory). Every other unit named here is Replicate's, the commander included.

## How the game picks these files

The game reads every file under `pa/ai/unit_maps/`, `pa/ai/fabber_builds/`, `pa/ai/factory_builds/`, `pa/ai/platoon_builds/`, and `pa/ai/platoon_templates/`, in all subfolders, from the base game and from every mod. The Replicate files sit beside the base game's and replace none of them.

A build entry belongs to a faction through its `builders`. The base game's unit map names `Commander` as `Commander & Custom58`, and its fabbers and factories by file, so no base-game entry finds a Replicate unit to do the work. The Replicate entries name Replicate units only, so an AI playing a base-game commander never uses them. Platoon builds have no `builders` and take any unit that fits their template, so the base game's land platoons take Combat Grugs. The mod has no platoon files of its own.

The files are for the base game's AI (`/pa/ai`). The Queller AI reads its own folders (`/pa/ai_queller/...`) and has no Replicate files there, so a Queller AI with a Replicate commander does nothing.

## What the faction gives the AI

| Unit                          | Unit-map key                                                                                                                                           | The AI uses it as                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Commander                     | `ReplicateCommander`                                                                                                                                   | A builder of factories, defences, radar, and teleporters                                                      |
| Factory (`factory_1_ai`)      | `ReplicateFactory`                                                                                                                                     | The metal extractor and the only factory. It must stand on a metal spot                                       |
| Grug (`r_grug`)               | `ReplicateGrug`                                                                                                                                        | The fabber. It builds every structure and lays the mines                                                      |
| Combat Grug (`r_grug_combat`) | `ReplicateCombatGrug`                                                                                                                                  | The army. It is the Grug without `UNITTYPE_Fabber` and `UNITTYPE_Construction`, so the AI puts it in platoons |
| Structures                    | `ReplicateLandDefense`, `ReplicateAirDefense`, `ReplicateUmbrella`, `ReplicateRadar`, `ReplicateArtillery`, `ReplicateTeleporter`, `ReplicateLandMine` | The same roles as the base game's units they are copies of                                                    |

The Wall (`r_wall`) has no key: the base game's own wall entry has priority 0 and is never used.

A commander's unit file can name the unit-map keys of its faction's basic and advanced metal extractors in `ai_metal_extractor_names`. When the server reads them, its log has a `Found faction replacement 'BasicMetalExtractor' => ...` line. What the engine does with them is not known. Replicate's commander has none, and this mod does not add them: that takes a copy of Replicate's commander, which goes stale when Replicate changes it and must win over Commander-Merger's copy. The AI claims metal spots without them. On labs 124753, an Absurd AI against an idle commander on The Ardennes built its factories as fast without them as with them: 15 at 9:40 in two games without them, and in one with them. For the attack, see "What a game looks like".

## The units this mod adds

Players do not build either: the mod gives neither a build bar slot.

- The Combat Grug (`r_grug_combat`) is Replicate's Grug through `base_spec`, with its own `unit_types` (see "Platoons"). It also fixes two things the Grug gets wrong, because the AI builds hundreds of them and each one would log both errors. The Grug can be carried but has no `attachable` block, so the server logs a `Transportable error` for each one; the Combat Grug has the block the base game's Dox carries. The Grug's animation tree has a recoil control for `bone_recoil_gun`, which its model lacks, so the client logs `Could not find bone` for each one; the Combat Grug's `model.animtree` names a copy of the tree without that control. `model` is an object, so the rest of the Grug's model stays. It also has the base game's capture effect, which the Grug lacks; `events` is an object, so the Grug's other events stay.
- The AI's factory (`factory_1_ai`): see "Factory" below.

## Where each entry comes from

`scripts/derive-ai.js` writes every file under `pa/ai/`. Each Replicate entry is one base-game entry, or one Penchant AI entry, with its unit-map keys and unit-type expressions changed to the faction's and the further edits listed here. The script's `PLAN` table is the full list; this section explains the edits.

The base-game entries are read from the game install: `pa_ex1/ai/` where a file exists there, `pa/ai/` otherwise. The files in this repository were made from build 124753, a labs build; build 124751 gave the same files. They use no build condition that the public build (124731) lacks.

### Changes made to every entry

- The name gets the prefix `Replicate - `.
- `builders` keeps the Commander and the bot fabbers, as `ReplicateCommander` and `ReplicateGrug`. Builders the faction has no unit for are dropped.
- `Structure & MetalProduction`, and the base game's two expressions for a factory, become `Structure & Factory & Custom5`. The Replicate factory carries neither `MetalProduction` nor `Construction`.

### Economy: `fabber_builds/replicate/commander_economy_builds.json`, `fabber_economy_builds.json`

The factory takes the place of the metal extractor in the base game's extractor entries, with the same priorities, so the AI expands across metal spots as it does for the base game.

Two things differ, because the factory is also the faction's only source of energy:

- `Replicate - Factory - Desire` and `Replicate - Factory - cdr Desire` each have a twin, `Desire Energy`, one priority lower, with `DesireEnergy` in place of `DesireMetal`. An AI that is short of energy builds another factory.
- `Replicate - Factory - cdr` is the base game's `Basic Bot Factory` entry for the Commander, placed as an extractor is and built when the AI can afford its drain and a metal spot is free. It is the entry that builds the first factory.

The base game's energy plant, storage, and advanced extractor entries have no Replicate copy.

### Factory: `factory_builds/replicate/factory_land_builds.json`

- `Replicate - Grug` is the base game's `Advanced Bot Fabber` entry. The base game's test `NeedAdvancedBotFabber` counts advanced fabbers against advanced factories, so it is replaced by a count the faction can meet: fewer than two Grugs for each factory on the planet.
- `Replicate - Combat Grug` is the base game's `Advanced Assault Bot` entry, one priority below the Grug.

The AI builds a factory of its own, `factory_1_ai`, which builds only what it is ordered to build. Replicate's factory, `factory_1`, carries a repeating Grug order (`initial_build_spec` with a `Continuous` stance). Under the AI that order ran beside the AI's, every factory alternated Grug and Combat Grug whatever these entries said, and the AI had 267 Grugs for 21 factories after 15 minutes.

`factory_1_ai` is a whole copy of Replicate's `factory_1` without the order, with a description that says only the AI builds it. It is not a `base_spec` child: `factory` is an object, objects merge key by key, and a child cannot remove a key its base has. It keeps the factory's strategic icon through `si_name`, and it has no build bar slot, so players do not build it. It also has the base game's capture effect, which Replicate's factory lacks. `test/units.test.js` fails if the two files differ in anything else.

### Defence, intel, artillery, teleporters

`fabber_defense_builds.json`, `fabber_intel_builds.json`, `fabber_offense_builds.json`, and `fabber_misc_builds.json` hold the base game's entries for the single laser tower, the missile tower, the Umbrella, the radar, the Holkins, the teleporter, fabber assistance, and fabbers teleporting to another planet. Only the keys and expressions change.

### Mines: `fabber_builds/replicate/minelayer.json`

The two entries are Penchant AI's `Minelayer - Basic Mine Defense - Field` and `Minelayer - Basic Mine Defense - Mex` (`scripts/ai-sources/penchant_fabber_minelayer.json` is Penchant's file at commit `e80d2e9`, under the MIT License), with these changes:

- The `HasPersonalityTag Minelayer` test is removed, so every AI that plays Replicate lays mines.
- The builder is the Grug. Penchant uses the combat fabber, and the faction has none.
- `instance_count` is 1 and both entries share one count, so one Grug lays mines at a time. Penchant puts no limit on the entries and builds a few combat fabbers for the job. Grugs are the faction's only fabbers, so without a limit any number of them could be laying mines while defences and radar wait.
- Penchant lays mines at bases that have no factory. Every Replicate base is a factory, so the test for an outpost is a base with no teleporter, and the count of structures does not leave factories out.

Penchant's entry that builds the combat fabber has no Replicate copy.

### Platoons

None. The Combat Grug is a `Bot` with no `Fabber` and no `Construction` type, which is what the base game's land platoons ask for, so its scout, raid, attack, and transfer platoons take Combat Grugs as they take a Dox. `test/ai.test.js` holds the base game's expressions and checks the Combat Grug against them.

The `Construction` type matters beyond the templates. A Combat Grug that carried it formed platoons from templates of its own and attacked an enemy that had a base, but the test `CanAttackWithPoolUnitsLand` never passed against an enemy commander standing alone. Two games against an idle commander differed only in that type, and each had a debug build that reported the test. With the type, the test failed on every check for 25 minutes, with 535 Combat Grugs waiting. Without it, the test passed whenever a Combat Grug was free, and they attacked from the second minute. The cause inside the game is not known.

## What a game looks like

Seen with an Absurd AI on The Ardennes, on labs builds 124751 and 124753.

- The first factory is complete at 0:46 and the first Grug at 0:58. The AI holds about two Grugs for each factory and has about 20 factories at 15:00.
- One Grug lays mines at a time: about 45 mines in 15 minutes.
- Against an AI that builds a base, Combat Grugs leave from the second minute, a few at a time, as the base game's raid platoons do.
- Against a commander that stands alone and builds nothing, the two builds differ, with no change in the mod between them:
  - On 124753, Combat Grugs leave as they are built, damage the commander from minute 4 or 5, and kill it at about 11:50 (two games). Five later games, polled every 2 minutes 20 seconds of game time, had it dead between 8:30 and 12:30 in four. In the fifth it died between 14:20 and 16:40, with 362 Combat Grugs alive at 14:20: the wait seen on 124751. Two of the five had no `ai_metal_extractor_names`: the one that waited, and one that did not.
  - On 124751, they waited in the base until about 270 existed, at 12 to 13 minutes, then went together and killed the commander at about 15:00 (two games). The base game's AI with its own units did not wait. By elimination the attack test held them; the reason is not known.
- On 124751, a debug build that reported `CanAttackWithPoolUnitsLand` removed that wait: with one in the files, Combat Grugs left from the second minute. Do not judge attack timing from a game that has one.

## Remaking the files

```sh
npm run derive:ai            # write pa/ai/ from the install
npm run derive:ai -- --check # write nothing; fail if pa/ai/ differs
```

The script reads the install at its default Steam path. Give another with `--media=<path to media>` or the `PA_MEDIA` environment variable.

After a game patch, run it, read the diff, and test the result in game. Then set `SOURCE_BUILD` in the script to the new build. `test/ai.test.js` compares `pa/ai/` with the script's output only while the install is at `SOURCE_BUILD`, because Steam can move the install to another build at any time.

Do not edit a file under `pa/ai/` by hand. Change the script, so that the next run does not undo the edit.
