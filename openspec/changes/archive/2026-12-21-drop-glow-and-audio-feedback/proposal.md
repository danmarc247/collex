# Proposal: Escalating Drop Glow, Tiered Drop Audio & Furniture Demolition Foley

## Why

1. **Flat Drop Visual Hierarchy:** In `src/game/view/fx/drops.ts`, gear drops from Tier 1 (Common, White) through Tier 5 currently render with the **same** beam height, beam radius, ring radius, and gain. Common drops visually compete with high-tier drops instead of fading into the floor while Artifact/Tier 6 drops deliver an unmistakable large visual beat.
2. **Flat & Overly Loud Secondary Drop Audio:** In `src/engine/audio/sounds.ts`, `drop_t1` (`gain: 0.45`) is as loud as `drop_t2` (`0.45`), and secondary drops (`drop_scrip`, `drop_tape`, `drop_stim`, `drop_redaction`) sit at `gain: 0.35`, making currency/crafting drops nearly as loud as gear drops and intrusive during multi-drop bursts.
3. **Furniture Demolition Foley Coverage:** Destructible interior furniture and cover props need cohesive, material-accurate demolition foley (wood splinter, metal clang/crumple, electronic spark/pop, ceramic/glass shatter, concrete/stone crumble) wired cleanly to every destruction event with polyphony caps so smashing rooms feels tactile without clipping.

## What Changes

1. **Monotonically Escalating Drop Glow & Beam Profile (`src/game/view/fx/fx-tuning.ts`, `src/game/view/fx/drops.ts`):**
   - Introduce `DROP_TIER_VISUALS[1..6]` scaling `beamHeightScale`, `beamRadiusScale`, `glowGain`, `coreGain`, `ringRadiusScale`, `ringAlpha`, and `impactBurst` monotonically from Tier 1 (Common / White: almost nothing — whisper-subtle floor glint, zero/negligible beam) up to Tier 6 (Artifact / Paradox: **large visual beat** — towering chromatic-split beam, wide halo, prominent polygon sigil, and touchdown shockwave ring burst).
   - Keep zero additional draw calls (instanced beam & decal batches remain unchanged).
2. **Clarity-Escalating Gear Drop Audio & Subtle Secondary Drop Cues (`src/engine/audio/sounds.ts`, `src/engine/audio/engine.ts`):**
   - Retune `drop_t1`..`drop_t6` so clarity, harmonic richness, duration, and gain escalate strictly with rarity (`drop_t1` quiet soft thud `<= 0.22` → `drop_t6` unmistakable large Artifact beat `>= 0.92` with deep sub-impact + crystalline tail and priority protection).
   - Retune secondary drops (`drop_scrip`, `drop_tape`, `drop_stim`, `drop_redaction`, plus crafting/augmentation materials) to **tiny, non-intrusive** distinct signatures (`gain <= 0.20`, short duration `<= 0.12s`, `maxPerFrame <= 2`, cooldown throttle so simultaneous currency/material showers never spam or mask gear drops).
3. **Material-Matched Furniture Demolition Sounds (`src/engine/audio/sounds.ts`, `src/game/game.ts`):**
   - Define and wire distinct demolition cues for `wood`, `metal`, `electronic`, `glass`, and `concrete` furniture/cover destruction events (`furniture_break_wood`, `furniture_break_metal`, `furniture_break_electronic`, `furniture_break_glass`, `furniture_break_concrete`) with pitch variation, spatial attenuation, and per-frame polyphony cap (`<= 3`).
