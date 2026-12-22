## 1. Director (tests first)

- [x] 1.1 Failing unit tests in `tests/unit/audio/musicDirector.test.ts` for the state table, hysteresis (0.5 s in, 3 s out), boss priority and the slot choice per tileset and scene
- [x] 1.2 `src/game/musicDirector.ts`: pure `nextMusicState(prev, facts, dt)` and `slotFor(scene, tilesetId)`, reading the slot names of `public/music/manifest.json`; no Web Audio, no three

## 2. Player with stems

- [x] 2.1 Failing tests in `tests/unit/audio/musicPlayerStems.test.ts` with a fake `AudioContext`: stems start on one `currentTime`, gains follow the state table, duck levels, volume clamp, LRU eviction at 80 MB, missing stem
- [x] 2.2 `src/engine/audio/musicPlayer.ts`: `playSlot`, `setState`, `setDuck`, per-stem gains, music bus, memory cap; keep `playFor` and `loadLocalFile` working for the debug view
- [ ] 2.3 `src/engine/audio/api.ts` and `src/game/storage.ts`: `music` volume (0 to 1, default 0.7) saved with the settings; slider in the settings panel (`src/game/hud/`)

## 3. Wiring and loading

- [ ] 3.1 `src/game/game.ts`: build the facts once per frame (flow state, `mix.combat`, boss awake, dialogue and menu flags, collapse phase) and call the director; dynamic `import()` of the music module after the first frame and the first gesture
- [ ] 3.2 Browser test `tests/browser/music.browser.test.ts`: boot with `?test=1`, no music request before the first frame, no error with an empty `public/music/`
- [ ] 3.3 Update `public/music/README.md` and `manifest.json` with the stem names (`<slot>.calm.mp3`, `<slot>.combat.mp3`, `boss.mp3`) and the length and size limits

## 4. Review

- [ ] 4.1 Run `npm run verify`; with two owner-supplied test loops, record a clip that walks hub, sector, fight, boss, dialogue and collapse
- [ ] 4.2 Owner decides option A, B or C in `design.md` and signs off the mix levels
