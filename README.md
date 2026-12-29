# Replicate AI

A server mod for Planetary Annihilation: TITANS that lets the AI play Replicate, the small robot faction of the [Replicate](https://github.com/BotWhan/com.pa.replicate) mod by Bot, Taiga, and Bill. Give an AI the Replicate commander in the lobby.

The mod needs Replicate and [Mod Changelogs](https://github.com/Quitch/Mod-Changelogs). Community Mods installs and enables both with this one. Players keep Replicate's own units as they are.

The AI it teaches is the base game's. A Queller AI given the Replicate commander does nothing.

## Development

Work happens on `develop`, where the mod's identifier is `com.pa.quitch.replicate-ai-dev`, so a checkout in PA's `server_mods` folder loads beside the released mod. `main` holds releases.

```sh
npm ci --ignore-scripts
npm run verify
```

[CLAUDE.md](CLAUDE.md) describes the layout, the checks, and the release steps. [docs/ai.md](docs/ai.md) describes how the AI plays.

## Licence

[MIT](LICENSE). Copyright (c) 2024 BotWhan. Copyright (c) 2026 Quitch.
