# The Replicate AI

How the AI plays Replicate, where each of its files comes from, and how to remake them.

The faction is the Replicate mod's (`pa.mla.unit.replicate`), which this mod depends on. This mod ships the AI's files and two units only the AI builds (the Combat Grug and the AI's factory). Every other unit named here is Replicate's, the commander included.

## How the game picks these files

The game reads every file under `pa/ai/unit_maps/`, `pa/ai/fabber_builds/`, `pa/ai/factory_builds/`, `pa/ai/platoon_builds/`, and `pa/ai/platoon_templates/`, in all subfolders, from the base game and from every mod. The Replicate files sit beside the base game's and replace none of them.

A build entry belongs to a faction through its `builders`. The base game's unit map names `Commander` as `Commander & Custom58`, and its fabbers and factories by file, so no base-game entry finds a Replicate unit to do the work. The Replicate entries name Replicate units only, so an AI playing a base-game commander never uses them. Platoon builds have no `builders` and take any unit that fits their template, so the base game's land platoons take Combat Grugs. The mod has no platoon files of its own.

The files are for the base game's AI (`/pa/ai`). The Queller AI reads its own folders (`/pa/ai_queller/...`) and has no Replicate files there, so a Queller AI with a Replicate commander does nothing.

## What the faction gives the AI

| Unit                          | Unit-map key                                                                                                | The AI uses it as                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Commander                     | `ReplicateCommander`                                                                                        | A builder of factories, defences, radar, and teleporters                                                      |
| Factory (`factory_1_ai`)      | `ReplicateFactory`                                                                                          | The metal extractor and the only factory. It must stand on a metal spot                                       |
| Grug (`r_grug`)               | `ReplicateFabberGrug`                                                                                       | The fabber. It builds every structure the AI uses                                                             |
| Combat Grug (`r_grug_combat`) | `ReplicateCombatGrug`                                                                                       | The army. It is the Grug without `UNITTYPE_Fabber` and `UNITTYPE_Construction`, so the AI puts it in platoons |
| Structures                    | `ReplicateLandDefense`, `ReplicateAirDefense`, `ReplicateUmbrella`, `ReplicateRadar`, `ReplicateTeleporter` | The same roles as the base game's units they are copies of                                                    |

The Wall (`r_wall`) has no key: the base game's own wall entry has priority 0 and is never used. The Land Mine (`r_mine`) has no key either: Replicate gives players no build bar slot for it, so the AI does not build it. The Holkins (`r_artillery`) has no key either: only the Commander and the Grugs can build it, a Grug builds it alone at 2 metal a second, and it costs 10,000 metal, so one Grug takes 5,000 seconds and the Commander about 670 seconds. In earlier versions of these files the AI started one in each base with two factories, and one game had 8 of them.

A commander's unit file can name the unit-map keys of its faction's basic and advanced metal extractors in `ai_metal_extractor_names`. When the server reads them, its log has a `Found faction replacement 'BasicMetalExtractor' => ...` line. What the engine does with them is not known. Replicate's commander has none, and this mod does not add them: that takes a copy of Replicate's commander, which goes stale when Replicate changes it and must win over Commander-Merger's copy. The AI claims metal spots without them. On build 124753, an Absurd AI against an idle commander on The Ardennes built its factories as fast without them as with them: 15 at 9:40 in two games without them, and in one with them. For the attack, see "What a game looks like".

## The units this mod adds

Players do not build either: the mod gives neither a build bar slot.

- The Combat Grug (`r_grug_combat`) is Replicate's Grug through `base_spec`, with its own `unit_types` (see "Platoons"). It sets the Grug's name and description, so a player sees a Grug. They are written out, not inherited: Community Mods reads a mod's unit file without its `base_spec`. It also fixes two things the Grug gets wrong, because the AI builds hundreds of them and each one would log both errors. The Grug can be carried but has no `attachable` block, so the server logs a `Transportable error` for each one; the Combat Grug has the block the base game's Dox carries. The Grug's animation tree has a recoil control for `bone_recoil_gun`, which its model lacks, so the client logs `Could not find bone` for each one; the Combat Grug's `model.animtree` names a copy of the tree without that control. `model` is an object, so the rest of the Grug's model stays. It also has the base game's capture effect, which the Grug lacks; `events` is an object, so the Grug's other events stay.
- The AI's factory (`factory_1_ai`): see "Factory" below.

## Where each entry comes from

`scripts/derive-ai.js` writes every file under `pa/ai/`. Each Replicate entry is one base-game entry, with its unit-map keys and unit-type expressions changed to the faction's and the further edits listed here. The script's `PLAN` table is the full list; this section explains the edits.

The base-game entries are read from the game install: `pa_ex1/ai/` where a file exists there, `pa/ai/` otherwise. The files in this repository were made from build 124753.

### Changes made to every entry

- The name gets the prefix `Replicate - `.
- `builders` keeps the Commander and the bot fabbers, as `ReplicateCommander` and `ReplicateFabberGrug`. Builders the faction has no unit for are dropped.
- `Structure & MetalProduction`, and the base game's two expressions for a factory, become `Structure & Factory & Custom5`. The Replicate factory carries neither `MetalProduction` nor `Construction`.
- Every entry under `fabber_builds/` has an `instance_count` of -1, whatever it builds: any number of Grugs, and the Commander, may run one entry's task at once. The teleporter entries and `Teleport Fabber To Planet` keep the base game's 1.
- A `UnitCount`, `UnitCountOnPlanet`, or `AlliedUnitCountOnPlanet` test that counts the unit its own entry builds has `boolean` true, so it counts units still being built too, and a second builder does not start one while the first is unfinished. A count of any other unit counts finished units only: a Grug must not set off for a teleporter that is not finished. `UnitCountInBase` and `UnitRatioOnPlanet` count unfinished units without the flag. The script reads each unit's types from this repository's units and from Replicate's copy in `test/fixtures/`, so refresh that copy when Replicate changes them.

### Economy: `fabber_builds/replicate/commander_economy_builds.json`, `fabber_economy_builds.json`

The Commander and the Grugs each have one factory entry, and each builds a factory whenever a metal spot is free.

- `Replicate - Factory - cdr` is the base game's `Basic Metal Extractor - cdr Desire` entry with one test: a metal spot is free. The base game's Commander stops claiming metal spots once a fabber exists on its planet, and its extractor entries share one count with the fabbers'. This entry has neither, so the Commander keeps building factories beside the Grugs. It is the entry that builds the first factory. The base game's other Commander extractor entries have no Replicate copy.
- `Replicate - Factory` is the Grugs' only factory entry. It is the base game's `Basic Metal Extractor - Desire` entry with one test: a metal spot is free. Its `instance_count` is -1 and it shares no count, so every Grug builds a factory while a spot is free. Its priority, 501, is above every other Grug entry except four: `Teleport Fabber To Planet`, the two teleporter entries for another planet, and `Radar - Have none`. The base game's other extractor entries, its area builds among them, have no Replicate copy: a Grug cannot assist, so an area build gains nothing.

Every factory entry, the Commander's and the Grugs', also takes assisters, which the base game's extractor entries do not. The numbers, `min_num_assisters` 2 and `max_num_assisters` 5, are read from the base game's `Basic Bot Factory` entry, as the Replicate factory is a basic factory; the base game's advanced factory entries take 3 to 5. Only the Commander can assist, through `Fabber Assist` (see "Defence, intel, teleporters").

The base game's energy plant, storage, and advanced extractor entries have no Replicate copy.

### Factory: `factory_builds/replicate/factory_land_builds.json`

- `Replicate - Fabber Grug` is the base game's `Advanced Bot Fabber` entry. It keeps the base game's tests that the AI can afford the build and the Grug's drain. The base game's `NeedAdvancedBotFabber` does not count the Replicate factory and never passes (two games on The Ardennes held 3 Grugs, the minimum, all game), so it is replaced by a count: fewer than two Grugs for each factory on the planet. A factory makes 9 metal a second and its build arm uses 6, so the 3 left pay for 1.5 Grug build arms; Grugs spend part of their time walking between sites, so two for each factory keeps their arms busy. In place of the base game's group that builds the first advanced fabber, it builds a Grug while the personality's minimum number of advanced fabbers is not met (`MetMinAdvancedFabberCount`), as the base game's `Basic Bot Fabber` entry does for basic fabbers. The Grug is an advanced unit (`UNITTYPE_Advanced`). It has no `BaseThreatened` test: a Grug fights as a Combat Grug does, so a threatened base still builds them. A Grug cannot assist: its build arm has no `assist_layers`.
- `Replicate - Combat Grug` is the base game's `Advanced Assault Bot` entry, one priority below the Grug.

The AI builds a factory of its own, `factory_1_ai`, which builds only what it is ordered to build. Replicate's factory, `factory_1`, carries a repeating Grug order (`initial_build_spec` with a `Continuous` stance). Under the AI that order ran beside the AI's, every factory alternated Grug and Combat Grug whatever these entries said, and the AI had 267 Grugs for 21 factories after 15 minutes.

`factory_1_ai` is a whole copy of Replicate's `factory_1` without the order. It keeps the factory's name and description, so a player sees Replicate's factory. It is not a `base_spec` child: `factory` is an object, objects merge key by key, and a child cannot remove a key its base has. It keeps the factory's strategic icon through `si_name`, and it has no build bar slot, so players do not build it. It also has the base game's capture effect and an exit side (`rolloff_dirs`), which Replicate's factory lacks. `test/units.test.js` fails if the two files differ in anything else.

A new Grug's first order is a move to the factory's exit point, 19 units out from the factory along its ramp. Without `rolloff_dirs`, that point is in the factory's own plane, and Replicate's factory tilts with the ground. On a steep spot, or where the ground beside a gentle one rises or drops, the point can be several units above or below the ground. Where it is, Grugs can circle it for good, with every later order queued behind the move. If that was the army's first factory, its Grugs never build, the Commander waits to assist one of them, and the army stays at two factories. With `rolloff_dirs`, the point was on the ground at the steep site where it was read (788 units from the planet's centre, against 794 without the key and Grugs at 788 to 791). Each base-game land factory has the key, with both its front and its back. The AI's factory names only its ramp side, `[0, -1, 0]`, because with both sides about two thirds of the Grugs seen leaving went through the back wall.

On 16 random moons (build 124757, 80 armies each way), three of the armies without the key still had two factories after three minutes, and none of the armies with it did. Grugs jammed at 5 of 280 factories without the key and at none of 302 with it. Three of the five stood on slopes over 20 degrees, where 7 of the 280 and 14 of the 302 stood. The armies grew alike: 8.6 factories without the key and 8.5 with it, 15.8 and 14.5 Grugs, 27.6 and 28.6 Combat Grugs. On four worlds with water, Combat Grugs still piled up at factories on the water's surface, at 5 of 53 without the key and 1 of 63 with it. That is too few to say whether the key helps there, or whether these are the pile-ups under "Known problems" in `CLAUDE.md`.

### Defence, intel, teleporters

`fabber_defense_builds.json`, `fabber_intel_builds.json`, and `fabber_misc_builds.json` hold the base game's entries for the single laser tower, the missile tower, the Umbrella, the radar, the teleporter, fabber assistance, and fabbers teleporting to another planet. Only the keys and expressions change, with two exceptions. Fabber assistance has the Commander as its only builder, because a Grug's build arm cannot assist. The base game's air and land defence entries each have a group that passes when the base has a Holkins or a tactical missile launcher; the AI builds neither, so the Replicate copies drop it. For the same reason, the base game's Holkins entry and its `Basic Radar - Need for Ranged` entry, which needs one of them in the base, have no Replicate copy (see "What the faction gives the AI").

### Platoons

None. The Combat Grug is a `Bot` with no `Fabber` and no `Construction` type, which is what the base game's land platoons ask for, so its scout, raid, attack, and transfer platoons take Combat Grugs as they take a Dox. `test/ai.test.js` holds the base game's expressions and checks the Combat Grug against them.

The `Construction` type matters beyond the templates. A Combat Grug that carried it formed platoons from templates of its own and attacked an enemy that had a base, but the test `CanAttackWithPoolUnitsLand` never passed against an enemy commander standing alone. Two games against an idle commander differed only in that type, and each had a debug build that reported the test. With the type, the test failed on every check for 25 minutes, with 535 Combat Grugs waiting. Without it, the test passed whenever a Combat Grug was free, and they attacked from the second minute. The cause inside the game is not known.

## What a game looks like

Seen with an Absurd AI on build 124753, with the files in this repository, at 5x speed.

- Against a commander that stands alone and builds nothing (The Ardennes): 13 factories at 5:00 and 34 at 10:05, with about 1.6 Grugs for each factory. Combat Grugs killed the commander at about 10:30. On Duelist, it died at about 10:04 with 36 factories.
- Against the base game's Absurd AI on The Ardennes: 30 factories, 20 laser towers, 23 missile towers, and 4 Umbrellas at 12:00. At 16:00 it had 34 factories, 165 Combat Grugs, and 22 Umbrellas, and both AIs were alive at 18:00. On Duelist both were alive at 18:00 too. In two games on earlier versions of these files, the base game's AI won at about 15:00 and 16:00.
- The AI builds no teleporter: each teleporter entry needs the AI on two planets, and Replicate has no unit that reaches another.

Before the factory entries were rewritten, the AI had about 20 factories at 15:00. Against a commander that stands alone, some games on 124753 left hundreds of Combat Grugs in the field for minutes with the commander alive. In one such game, polled every few seconds, no Combat Grug came closer than 130 to the commander, which a Combat Grug sees at 80, and the commander was never damaged. On 124751 Combat Grugs waited in the base until about 270 existed, at 12 to 13 minutes. A debug build that reported `CanAttackWithPoolUnitsLand` removed that wait, so do not judge attack timing from a game that has one.

## Remaking the files

```sh
npm run derive:ai            # write pa/ai/ from the install
npm run derive:ai -- --check # write nothing; fail if pa/ai/ differs
```

The script reads the install at its default Steam path. Give another with `--media=<path to media>` or the `PA_MEDIA` environment variable.

After a game patch, run it, read the diff, and test the result in game. Then set `SOURCE_BUILD` in the script to the new build. `test/ai.test.js` compares `pa/ai/` with the script's output only while the install is at `SOURCE_BUILD`, because Steam can move the install to another build at any time.

Do not edit a file under `pa/ai/` by hand. Change the script, so that the next run does not undo the edit.
