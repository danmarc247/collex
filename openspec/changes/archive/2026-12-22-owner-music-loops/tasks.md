## 1. Plan and docs

- [x] 1.1 Record the owner decision and the 41-slot list in `GAME.md` (scope, out of scope, audio quality bar, decisions log)
- [x] 1.2 Rewrite every other music statement (`DESIGN.md`, `GAMEDESIGN.md`, `ARCHITECTURE.md`, `README.md`, `AGENTS.md`, `docs/`, `.agents/skills/`, `style-refs/`) to the slot plan
- [x] 1.3 Rewrite `public/music/README.md`, `README.txt` and `manifest.json` to the 41 slots with display names

## 2. Specs

- [x] 2.1 Align main specs and open changes that mention music with the slot plan
- [x] 2.2 Withdraw `music-score` and `dynamic-loop-music-system`; close their beads as superseded

## 3. Code

- [x] 3.1 Pure slot table with the 41 files and the slot choice from game state
- [x] 3.2 Single-loop player through the music input: 1.1 s crossfade, two decoded buffers, 12 MB cap, silent on missing slot
- [x] 3.3 Wire title, credits panel, hub, zone, boss (30/45 m, capstone), finale fight and won into the game frame
- [x] 3.4 Debug view shows the current slot and whether its file is present; local audition stays
- [x] 3.5 Remove stem, layered and fallback code (`musicMixer.ts`, `musicManifest.ts`, calm/combat stems, `default.mp3` lookup)

## 4. Tests

- [x] 4.1 Unit: slot count and zone/hub/boss coverage against tilesets and ecology bosses
- [x] 4.2 Unit: slot choice for title, credits, hub, zone, boss hysteresis, capstone, finale, won, endless floor
- [x] 4.3 Browser: empty folder makes no request; missing slot silent; old names ignored; slider at zero; decoded cap; oversized file
- [x] 4.4 `npm run verify` (each part run; two end-to-end checks fail the same way without this change: hub nameplate at 11 px, and the timing-dependent skip-tutorial test)
