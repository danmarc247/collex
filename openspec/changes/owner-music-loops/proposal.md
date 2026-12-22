## Why

The owner set the music plan on 22 Dec 2026 and asked for it to replace every older music assumption in the project:

- No generated music. Agents compose, generate and source none.
- The owner supplies seamless loops for the main menu, the hubs, each zone, each zone's boss encounter, the won game and the credits.

Older documents disagree with this and with each other. `GAME.md` said "No music". `as-built-baseline/music-player` keeps the player in the debug view only. The open changes `music-score` (calm and combat stems per sector) and `dynamic-loop-music-system` (tension-banded layers, pools, LRU streaming) describe layered scores the owner did not ask for. `public/music/manifest.json` uses scene and `default.mp3` fallbacks. This change replaces all of them with one plan: **one loop per slot, 41 slots**.

## What Changes

- A fixed list of 41 music slots, each one owner-supplied MP3 file in `public/music/`:

  | Group | Loops | Files |
  |---|---:|---|
  | Main menu | 1 | `menu.mp3` |
  | Hubs (Outpost I to V) | 5 | `hub_1.mp3` … `hub_5.mp3` |
  | Zones (5 Sectors × 3 Zones + the finale map) | 16 | `zone_<tilesetId>.mp3` |
  | Boss encounters (one per zone, plus the Sector II capstone) | 17 | `boss_<tilesetId>.mp3`, `boss_cobalt_leviathan.mp3` |
  | Won game | 1 | `won.mp3` |
  | Credits | 1 | `credits.mp3` |
  | **Total** | **41** | |

- The game picks the slot from what is on screen: title and roster, credits panel, hub, zone, an awake boss nearby, the defeated Pale Sovereign.
- A missing file leaves its slot silent. There is no fallback chain (`default.mp3`, scene files, `.calm`/`.combat` stems are gone).
- The same file can be copied into several slots if the owner wants fewer distinct loops.
- Endless Stacks floors and the prologue play the zone and boss loops of the tileset they use; they need no files of their own.
- **BREAKING** for the owner's folder: the earlier names (`title.mp3`, `hub.mp3`, `tenement.mp3`, `<tileset>.calm.mp3`, `default.mp3`, …) no longer play.
- The open changes `music-score` and `dynamic-loop-music-system` are withdrawn; this change supersedes them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `music-player`: fixed slot list replaces the lookup order; the game drives the player in normal play instead of the debug view only.

## Impact

- Docs: `GAME.md`, `DESIGN.md`, `GAMEDESIGN.md`, `ARCHITECTURE.md`, `README.md`, `docs/`, `.agents/skills/game-audio`, `public/music/README.md`, `README.txt`, `manifest.json`.
- Specs: `openspec/specs/music-player`, other specs and open changes that mention music.
- Code: `src/game/musicSlots.ts` (slot list and choice), `src/game/game/ownerMusic.ts` (game state to slot), `src/engine/audio/ownerLoop.ts` (one loop with crossfade), `vite.config.ts` (file list). `musicPlayer.ts` keeps only the debug audition. Removed: `musicDirector.ts`, `scoreSession.ts`, `stemPlayer.ts`, `musicMixer.ts`, `musicManifest.ts`.
- No new package. No audio file is added by agents.
- Sound change: owner decision recorded on 22 Dec 2026.
