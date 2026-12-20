# Verification: drop-glow-and-audio-feedback

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| Common white drop has minimal glow and no tall beam | `tests/unit/fx/dropGlow.test.ts` | Collex-hcvg.1 | passed 2026-12-20 |
| Glow and beam scale monotonically through Tier 6 Artifact large beat | `tests/unit/fx/dropGlow.test.ts` | Collex-hcvg.1 | passed 2026-12-20 |
| Gear drop audio escalates strictly in gain and clarity from Common to Artifact | `tests/unit/fx/dropGlowAndAudio.test.ts` | Collex-hcvg.2 | passed 2026-12-20 |
| Money and crafting drops play tiny non-intrusive cues | `tests/unit/fx/dropGlowAndAudio.test.ts` | Collex-hcvg.2 | passed 2026-12-20 |
| Every destructible material resolves to a distinct demolition sound cue | `tests/unit/fx/dropGlowAndAudio.test.ts` | Collex-hcvg.3 | passed 2026-12-20 |
