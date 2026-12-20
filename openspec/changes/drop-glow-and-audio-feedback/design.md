# Design: Escalating Drop Glow, Tiered Drop Audio & Furniture Demolition Foley

## 1. Per-Tier Drop Glow & Beam Curve (`fx-tuning.ts` & `drops.ts`)

| Tier | Rarity | Beam Height Scale | Beam Radius Scale | Glow Gain | Ring Scale / Alpha | Special Beat |
|---:|---|---:|---:|---:|---:|---|
| 1 | Common (White) | `0.0` (no vertical column) | `0.0` | `0.12` (subtle item glint only) | `0.55` / `0.18` | Almost nothing |
| 2 | Uncommon | `0.42` | `0.65` | `0.42` | `0.78` / `0.45` | Short soft column |
| 3 | Rare | `0.78` | `0.85` | `0.76` | `0.95` / `0.72` | Clear crisp column |
| 4 | Epic | `1.15` | `1.05` | `1.08` | `1.12` / `0.88` | Strong luminous column |
| 5 | Legendary | `1.55` | `1.28` | `1.45` | `1.32` / `0.96` | Commanding pulsing beam |
| 6 | Artifact / Paradox | `2.15` | `1.65` | `1.95` | `1.65` / `1.00` | **LARGE beat**: chromatic split + touchdown shockwave ring |

- All scaling is pure data (`DROP_TIER_VISUALS` table in `src/game/view/fx/fx-tuning.ts`) consumed by `Drops.update()` in `src/game/view/fx/drops.ts` with zero extra draw calls.
- On Tier 6 touchdown (`age` crossing `DROP.arcSteps` window), push an expanding radial shockwave ring onto the existing additive `DecalBatch`.

## 2. Drop Audio Clarity Curve & Non-Intrusive Secondary Cues (`sounds.ts`)

| Sound ID | Category | Target Gain | Clarity / Timbre | Max / Frame |
|---|---|---:|---|---:|
| `drop_t1` | Common gear | `0.20` | Muffled soft thud (LP 450 Hz, 70 ms) | 3 |
| `drop_t2` | Uncommon gear | `0.34` | Crisp metallic tap + light harmonic ping | 3 |
| `drop_t3` | Rare gear | `0.48` | Clear two-note crystalline chime | 2 |
| `drop_t4` | Epic gear | `0.64` | Resonant bell dyad + warm sub-pulse | 2 |
| `drop_t5` | Legendary gear | `0.80` | Clear shimmering chord + deep sub-hit | 1 |
| `drop_t6` | Artifact / Paradox | `0.95` | **LARGE beat**: deep sub-bass drop + unmistakable high-clarity harmonic/chromatic tail | 1 |
| `drop_scrip` | Money (Scrip) | `0.16` | Tiny crisp coin/chit clink (HP filtered, 60 ms) | 2 |
| `drop_tape` | Crafting (Tape/Bolts) | `0.17` | Tiny muted mechanical spool/clink (75 ms) | 2 |
| `drop_stim` | Consumable (Stim) | `0.18` | Tiny hollow canister tap (80 ms) | 2 |
| `drop_redaction` | Crafting (Redaction) | `0.19` | Subtle soft tape-flutter whisper (110 ms) | 2 |
| `drop_augment` | Crafting/Augmentation | `0.20` | Tiny delicate glass/optic tick (90 ms) | 2 |

- Secondary cues (`scrip`, `tape`, `stim`, `redaction`, `augment`) MUST remain strictly quieter than `drop_t2` (`gain <= 0.20`) so they give tactile feedback without intruding on combat or masking rare gear drops.

## 3. Furniture Demolition Foley (`sounds.ts` & event routing)

- Map destructible material (`wood | metal | electronic | glass | concrete`) to dedicated procedural cues:
  - `furniture_break_wood`: dry crack + short low-mid splinter burst
  - `furniture_break_metal`: sharp metallic impact + damped resonant rattle
  - `furniture_break_electronic`: crisp arc-pop + brief static fizz + chassis thud
  - `furniture_break_glass`: bright high-passed crystalline shatter
  - `furniture_break_concrete`: heavy low-end crumble + gravel tail
- All demolition cues cap at `maxPerFrame: 3` with `pitchVar >= 0.06` so smashing multiple chairs/crates in one dash sounds varied and punchy without clipping.
