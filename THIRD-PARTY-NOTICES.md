# Third-party notices

This mod is licensed under the MIT License in [`LICENSE`](LICENSE). The files listed below hold content from Planetary Annihilation and from Penchant AI. Each section gives the terms that apply to that content.

## Planetary Annihilation

These files are derived from Planetary Annihilation's files, created by Uber Entertainment and owned by Planetary Annihilation Inc. since 2018. The base-game content in them remains under its owner's terms, and the MIT License covers only this mod's changes to it.

- `pa/ai/`: every build entry is a base-game AI entry with its units changed to the faction's, except the two entries in `pa/ai/fabber_builds/replicate/minelayer.json`.
- `pa/units/unit_list.json`: the base game's list with this mod's two units added.
- `pa/units/addon/r_grug_combat/r_grug_combat.json`: its `attachable` block and its `events.captured` effect are the base game's Dox's (`assault_bot`).
- `pa/units/addon/factory_1_ai/factory_1_ai.json`: its `events.captured` effect is the base game's Nuclear Missile Launcher's (`nuke_launcher`).

## Penchant AI

[Penchant AI](https://github.com/Quitch/AI-Personalities) by Quitch. Copyright (c) 2017 Quitch. Licensed under the MIT License.

- `pa/ai/fabber_builds/replicate/minelayer.json`: Penchant AI's two `Minelayer - Basic Mine Defense` entries. The faction's units replace Penchant's, the `Minelayer` personality test is removed, the test for an outpost counts factories as base structures, and one fabber lays mines at a time.

```text
MIT License

Copyright (c) 2017 Quitch

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
