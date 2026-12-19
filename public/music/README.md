# Collex Owner Music Loop Drop-In Guide (`public/music/`)

Collex ships with **zero bundled or procedurally generated music** (per `GAME.md` and `DESIGN.md`). Instead, `src/engine/audio/musicPlayer.ts` automatically detects, decodes, loops, and smoothly crossfades owner-supplied `.mp3` files placed in this folder, while leaving procedural SFX and environmental ambience untouched.

See [`manifest.json`](./manifest.json) for the full machine-readable slot specification, BPM ranges, and `mood.md` / `DESIGN.md` atmosphere notes.

---

## 1. How Drop-In Resolution Works

Whenever the player enters a Hub or Zone, `musicPlayer.playFor(scene, tilesetId)` checks `public/music/` (served at `./music/`) in strict priority order and crossfades (`1.1 s` linear `GainNode` ramp) to the first matching `.mp3` found:

1. **Per-Tileset override:** `./music/<tilesetId>.mp3` (any of the 21 `TilesetId` entries in `src/game/view/level/tilesets.ts`)
2. **Per-Scene fallback:** `./music/<scene>.mp3` (`hub.mp3`, `tenement.mp3`, `foundry.mp3`, `stacks.mp3`)
3. **Global fallback:** `./music/default.mp3`

Missing files are cached cleanly and skipped silently—an empty or partial `public/music/` directory never breaks boot or combat.

---

## 2. Auditioning Tracks Live in the `Tab` Debug Console

You can test any `.mp3` loop in real time against the live 3D scene and ambience mix **without copying files into `public/music/` first**:

1. Launch the game (`npm run dev`) and enter any Hub or Zone.
2. Press **`Tab`** (or **`F9`** / click `[DBG]`) to open the **Debug Sandbox & Atlas** (`src/game/hud/debugAtlas.ts`).
3. Open the **`LIVE STATE`** tab and locate **`MP3 LOOP ENGINE`**.
4. Use the **file picker** (`Choose File`) to load any local `.mp3` directly into `music.loadLocalFile(file)`. It decodes in-memory and crossfades into an immediate seamless loop.
5. Tap **`Tab`** again to hide the overlay and listen while moving and fighting; return to **`LIVE STATE`** and click **`STOP LOOP`** when done.

Once a loop feels right against `mood.md` and the procedural ambience layers, drop it into `public/music/` under the target slot filename below.

---

## 3. Slot Reference (Summary)

### Core & Narrative Slots

| Slot | Target Filename(s) | BPM | Mood / Reference (`mood.md`) |
|---|---|---:|---|
| `title` | `title.mp3` (or `default.mp3`) | 68–78 | 2:00 AM splintered Voronoi monolith (`ref-23`); sub-bass drone, crisp sparse transients |
| `hub` | `hub.mp3` (plus 5 Outpost overrides) | 74–86 | Outpost-04 Sanctuary (`ref-15`, `ref-16`); patch-bay console hum, calm clinical pulse |
| `installment_1` | `installment_1.mp3` / `tenement.mp3` | 108–120 | Surface & Sub-Deck; wet brutalist concrete, cobalt beams, tight industrial groove |
| `installment_2` | `installment_2.mp3` / `foundry.mp3` | 116–126 | Foundry & Ferrofluid; sodium amber floodlights, oxidized iron, heavy pneumatic drive |
| `installment_3` | `installment_3.mp3` / `stacks.mp3` | 118–128 | Gallery & Optic; mirror-black floors, lilac triptych bloom, glass harmonics |
| `installment_4` | `installment_4.mp3` / `stacks.mp3` | 112–124 | Blueprint & Bleached Space; high-key alabaster vellum, surgical minimalist pulse |
| `installment_5` | `installment_5.mp3` / `stacks.mp3` | 126–136 | Signal Collapse; black void, tensile filaments, relentless endgame polyrhythms |
| `boss` | `boss.mp3` | 132–144 | 6 Boss Archetypes; monumental low-end drops, arterial-crimson combat precision |
| `finale` | `finale.mp3` / `wet_room_finale.mp3` | 82–94 | Finale Breach (`ref-71`); split concrete opening to daylight sky, calm water, stillness |

### Per-Tileset Override Slots (All 21 `TilesetId` Entries)

Drop `<tilesetId>.mp3` into `public/music/` to score any specific Outpost or Zone individually:

- **Outpost-04 Hubs (5):** `projection_sanctuary.mp3`, `hub_foundry.mp3`, `hub_gallery.mp3`, `hub_bleach.mp3`, `hub_collapse.mp3`
- **Installment I Zones (3):** `corroded_noir.mp3`, `subdeck_media.mp3`, `cyanotype_vault.mp3`
- **Installment II Zones (3):** `sodium_lightbox.mp3`, `ferrofluid_forge.mp3`, `amber_dew.mp3`
- **Installment III Zones (3):** `bloom_gallery.mp3`, `triptych_monolith.mp3`, `polarized_prism.mp3`
- **Installment IV Zones (3):** `white_void.mp3`, `schematic_vellum.mp3`, `frost_monolith.mp3`
- **Installment V Zones (3):** `splintered_web.mp3`, `astrolabe_abyss.mp3`, `synaptic_cortex.mp3`
- **Installment V Finale (1):** `wet_room_finale.mp3`

---

## 4. Mastering & Loop Preparation Standards

To sit cleanly underneath Collex's procedural SFX and rain/light ambience (`GAME.md` Audio quality bar):

- **Integrated Loudness:** `-18 LUFS` integrated
- **True Peak Ceiling:** `<= -1.5 dBTP` (leaves headroom for the master limiter and combat transients)
- **Format:** Stereo `.mp3`, `48 kHz`
- **Seamless Loop Points:** Cut strictly at exact musical bar boundaries and waveform zero-crossings with LAME/encoder gapless framing clean so `AudioBufferSourceNode.loop = true` and `1.1 s` crossfades never click.
