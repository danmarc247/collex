## Context

Owner decision, 22 Dec 2026: no generated music; the owner supplies loops for the main menu, hubs, each zone, each zone's boss encounter, the won game and credits. The game has 5 Outpost hubs, 15 campaign zones in 5 Sectors plus the finale map `wet_room_finale` (16 combat zones, `GAME.md` scope), one boss per zone (`TILESET_ECOLOGIES[...].boss`), and a second boss in Amber Dew, the Sector II capstone Cobalt Leviathan (`SECTOR2_BOSS_ALIAS_TABLE`, `isCapstone: true`). The finale fight is the ensemble of twelve operatives followed by the Pale Sovereign (`FinalePhase` `ensemble`, `sovereign`); an ending sets phase `ending`.

The live path before this change was `ownerMusic` → `scoreSession` → `stemPlayer` with `musicDirector` choosing calm, combat and boss stems. `musicPlayer.ts` serves the debug audition. `musicMixer.ts` and `musicManifest.ts` are unused layered-score code.

## Goals / Non-Goals

**Goals:** one file per slot, 41 slots, chosen from game state; silent and request-free when files are absent; simple names the owner can fill from loops already prepared.

**Non-Goals:** stems, intensity layers, combat variants, tension bands, random pools, beat-quantised transitions, generated or placeholder audio, per-floor or per-wing loops.

## Decisions

- **Slot count.** 1 menu + 5 hubs + 16 zones + 17 bosses + 1 won + 1 credits = 41. Hubs get one loop each because each Outpost has its own look; the owner may copy one file five times. The finale counts as a zone because `GAME.md` counts 16 combat zones; its boss slot covers both the ensemble and the Pale Sovereign. The capstone gets its own slot because Amber Dew holds two separate boss encounters.
- **Names.** `menu`, `credits`, `won`, `hub_<1..5>` in Outpost order (I: `projection_sanctuary`, II: `hub_foundry`, III: `hub_gallery`, IV: `hub_bleach`, V: `hub_collapse`), `zone_<tilesetId>`, `boss_<tilesetId>`, `boss_cobalt_leviathan`. Tileset ids are stable in code and listed with display names in `public/music/README.md`.
- **Slot table in code.** One pure module lists the 41 slots and maps (flow, credits open, level tileset, boss state, finale phase) to a slot name. Tests compare it with `TILESET_IDS` and the ecology bosses so a new zone cannot ship without slots.
- **Boss hysteresis.** Enter at an awake boss within 30 m (the rule already used for the boss bar music distance), leave when no awake boss is within 45 m or the boss dies, so the loop does not flap at the edge.
- **Won.** From the defeat of the Pale Sovereign until the next level loads. A refusal is not a win: its last words and the Collapse are silent (the audio context sleeps there), then the menu or the Outpost loop plays.
- **Endless and prologue.** Use the tileset the floor resolves to; no extra slots.
- **Player.** One looping `AudioBufferSourceNode` per slot through the shared music input, 1.1 s crossfade, decoded cache of at most two buffers, 12 MB file cap (a 5-minute 320 kbps loop is about 12 MB; a level with its zone and boss loops stays inside the 25 MB per-level download budget at 192 kbps).
- **File list at build time.** `vite.config.ts` defines the MP3 names in `public/music/`; adding files needs a dev-server restart or rebuild.

## Risks / Trade-offs

- Owner files named after the old scheme stop playing → README lists the exact names; the debug view shows which slot is current and whether its file is present.
- Decoded loops are large (about 23 MB per stereo minute at 48 kHz) → two-buffer cap. Returning to a slot decodes its file again; the browser cache saves the download.
- Boss distance flaps in narrow arenas → 30/45 m hysteresis.

## Migration Plan

Withdraw `music-score` and `dynamic-loop-music-system` (folders removed, beads closed as superseded). Rewrite docs and manifest to the slot list. Replace the stem director and stem player; delete dead layered code and its tests.
