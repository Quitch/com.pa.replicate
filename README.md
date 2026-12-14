# Replicate Faction

A server mod for Planetary Annihilation: TITANS that adds Replicate, a small robot faction. Pick the Replicate commander in the lobby to play it.

This is Quitch's fork of [BotWhan/com.pa.replicate](https://github.com/BotWhan/com.pa.replicate), the mod by Bot, Taiga, and Bill. [CHANGELOG.md](CHANGELOG.md) lists what the fork changes.

## Development

Work happens on `develop`, where the mod's identifier is `pa.mla.unit.replicate-dev`, so a checkout in PA's `server_mods` folder loads beside the released mod. `main` holds releases.

```sh
npm ci --ignore-scripts
npm run verify
```

[CLAUDE.md](CLAUDE.md) describes the layout, the checks, and the release steps.

## Licence

[MIT](LICENSE). Copyright (c) 2024 BotWhan. Copyright (c) 2026 Quitch.
