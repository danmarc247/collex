# Tasks: Drop Glow, Tiered Drop Audio & Furniture Demolition Foley

- [ ] 1.1 Add `DROP_TIER_VISUALS` monotonic glow/beam/ring table to `src/game/view/fx/fx-tuning.ts` and wire it into `src/game/view/fx/drops.ts` (zero beam for Tier 1 Common white, escalating through Tier 6 Artifact large beat + touchdown shockwave ring)
- [ ] 1.2 Retune `drop_t1`..`drop_t6` for strictly escalating clarity/gain and retune/add tiny non-intrusive secondary cues (`drop_scrip`, `drop_tape`, `drop_stim`, `drop_redaction`, `drop_augment`) in `src/engine/audio/sounds.ts`
- [ ] 1.3 Add material-matched furniture demolition cues (`furniture_break_wood`, `furniture_break_metal`, `furniture_break_electronic`, `furniture_break_glass`, `furniture_break_concrete`) in `src/engine/audio/sounds.ts` and wire destruction event routing (depends: 1.2)
- [ ] 1.4 Add unit tests in `tests/unit/fx/dropGlowAndAudio.test.ts` covering all 5 OpenSpec scenarios and verify with `npm run typecheck`, `npm run architecture:check`, `npx biome check src/`, and `vitest` (depends: 1.1, 1.2, 1.3)
