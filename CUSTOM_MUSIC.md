# Custom music

No music is generated. The owner supplies every loop. The game has **42 slots**, and each slot plays one file:

| Group | Loops |
|---|---:|
| Main menu | 1 |
| Hubs | 5 |
| Zones | 16 |
| Boss encounters | 17 |
| Endings and credits | 3 |
| **Total** | **42** |

## Adding loops

1. Copy the `.mp3` files into the folder [`public/music/`](public/music/) with exactly the names below.
2. Restart `npm run dev`, or rebuild. The list of files is read when the game is built.

- A slot without a file is silent. There are no fallback files, stems or intensity layers.
- To use one loop in several places, copy it under each name.
- Endless floors and the prologue use the loops of the tileset they show.
- The debug view (tap `0` three times rapidly to reveal `DBG [0]`, then press `0`, LIVE STATE) shows the current slot and whether its file is there. Its file picker plays any local file without copying it first.

Setting music volume to zero prevents new loop downloads. A loop already playing in the same slot keeps its position while muted. The browser fetches a new file when its slot becomes active with music enabled. Check the download limits again after adding files to a release build.

## File names

### Main menu (1)

| File | Plays in |
|---|---|
| `menu.mp3` | Main menu: title screen and character roster |

### Hubs (5)

| File | Plays in |
|---|---|
| `hub_1.mp3` | Outpost I: Projection Sanctuary |
| `hub_2.mp3` | Outpost II: Sodium Sanctuary |
| `hub_3.mp3` | Outpost III: Optic Sanctuary |
| `hub_4.mp3` | Outpost IV: Bleached Sanctuary |
| `hub_5.mp3` | Outpost V: Collapse Sanctuary |

### Zones (16)

| File | Plays in |
|---|---|
| `zone_corroded_noir.mp3` | Sector I: Corroded Noir |
| `zone_subdeck_media.mp3` | Sector I: Sub-Deck Media |
| `zone_cyanotype_vault.mp3` | Sector I: Cyanotype Vault |
| `zone_sodium_lightbox.mp3` | Sector II: Sodium Lightbox |
| `zone_ferrofluid_forge.mp3` | Sector II: Ferrofluid Forge |
| `zone_amber_dew.mp3` | Sector II: Amber Dew |
| `zone_bloom_gallery.mp3` | Sector III: Bloom Gallery |
| `zone_triptych_monolith.mp3` | Sector III: Triptych Monolith |
| `zone_polarized_prism.mp3` | Sector III: Polarized Prism |
| `zone_white_void.mp3` | Sector IV: White Void |
| `zone_schematic_vellum.mp3` | Sector IV: Schematic Vellum |
| `zone_frost_monolith.mp3` | Sector IV: Frost Monolith |
| `zone_splintered_web.mp3` | Sector V: Splintered Web |
| `zone_astrolabe_abyss.mp3` | Sector V: Astrolabe Abyss |
| `zone_synaptic_cortex.mp3` | Sector V: Synaptic Cortex |
| `zone_wet_room_finale.mp3` | Sector V: Finale |

### Boss encounters (17)

| File | Plays in |
|---|---|
| `boss_corroded_noir.mp3` | Sector I: Corroded Noir boss, The Rorschach Auditor |
| `boss_subdeck_media.mp3` | Sector I: Sub-Deck Media boss, Deck-05 Sovereign |
| `boss_cyanotype_vault.mp3` | Sector I: Cyanotype Vault boss, Prussian Architect |
| `boss_sodium_lightbox.mp3` | Sector II: Sodium Lightbox boss, Monolith Arbiter |
| `boss_ferrofluid_forge.mp3` | Sector II: Ferrofluid Forge boss, Copper-Oxide Prime |
| `boss_amber_dew.mp3` | Sector II: Amber Dew boss, Amber Manifold |
| `boss_cobalt_leviathan.mp3` | Sector II: Amber Dew second boss, Cobalt Leviathan |
| `boss_bloom_gallery.mp3` | Sector III: Bloom Gallery boss, Ultraviolet Choreographer |
| `boss_triptych_monolith.mp3` | Sector III: Triptych Monolith boss, The Three-Panel Warden |
| `boss_polarized_prism.mp3` | Sector III: Polarized Prism boss, Ruby Chevron Prime |
| `boss_white_void.mp3` | Sector IV: White Void boss, Alabaster Coral |
| `boss_schematic_vellum.mp3` | Sector IV: Schematic Vellum boss, The Compass Vector |
| `boss_frost_monolith.mp3` | Sector IV: Frost Monolith boss, Gold-Veined Monolith |
| `boss_splintered_web.mp3` | Sector V: Splintered Web boss, Splintered Weaver |
| `boss_astrolabe_abyss.mp3` | Sector V: Astrolabe Abyss boss, Celestial Parallax |
| `boss_synaptic_cortex.mp3` | Sector V: Synaptic Cortex boss, Cortex Node Zero |
| `boss_wet_room_finale.mp3` | Sector V: Finale boss, the twelve operatives and The Pale Sovereign |

### Endings and credits (3)

| File | Plays in |
|---|---|
| `won.mp3` | Won game: the Pale Sovereign is defeated, until the next level loads |
| `refused.mp3` | Refused finale: under the last words, and again at [START NEW TAKE] after the Collapse |
| `credits.mp3` | Credits panel on the title screen |

The boss loop starts when the boss is awake within 30 m. It ends when the boss dies or is more than 45 m away. In the finale it plays for the whole fight. `refused.mp3` stops while the Collapse runs, because the Collapse has its own sound.

## Format

- Stereo `.mp3`, 48 kHz, at most 12 MB per file (about 5 minutes at 320 kbps, 8 at 192 kbps). Larger files are skipped with a console warning.
- -18 LUFS integrated, true peak at most -1.5 dBTP (`GAME.md`, Audio).
- Cut on an exact bar line, without silence at either end. The game loops the whole file and crossfades between slots in 1.1 s.
