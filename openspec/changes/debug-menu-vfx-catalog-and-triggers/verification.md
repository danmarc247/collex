# Verification: Debug Menu VFX Catalog and Live Triggers

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry Structure Loaded | `tests/unit/engine/vfxRegistry.test.ts` | BD-501 | Vitest passed 2026-12-22 at 80c6db36 — exposes all 7 VFX categories and valid metadata on every entry without duplicate IDs |
| Mode Classification | `tests/unit/engine/vfxRegistry.test.ts` | BD-501 | Vitest passed 2026-12-22 at 80c6db36 — exposes all 7 VFX categories and valid metadata on every entry without duplicate IDs |
| Orbital Glitch Presence | `tests/unit/engine/vfxRegistry.test.ts` | BD-502 | Vitest passed 2026-12-22 at 80c6db36 — completeness guard: registers all 14 ORBITAL_GLITCH_VARIANTS with direction and glitch profile |
| Ailment Glow Inspection | `tests/unit/engine/vfxRegistry.test.ts`, `tests/browser/effectPreview.browser.test.ts` | Collex-i3x7.6 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — registers all core subsystem VFX IDs · glows change the hero light and leave health alone |
| Combat Burst Trigger | `tests/unit/game/vfxPreview.test.ts` | Collex-i3x7.6 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — hit and critical bursts play where the hero stands, the critical one larger |
| Boss Telegraph Presence | `tests/unit/engine/vfxRegistry.test.ts`, `tests/browser/effectPreview.browser.test.ts` | Collex-i3x7.6 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — registers all core subsystem VFX IDs · each of the four warnings appears and vanishes |
| Environment Micro FX Presence | `tests/unit/engine/vfxRegistry.test.ts`, `tests/unit/game/vfxPreview.test.ts` | Collex-i3x7.6 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — registers all core subsystem VFX IDs · every entry either plays an effect or names the place where it is seen |
| Category Filtering and Search | `tests/unit/hud/vfxTab.test.ts` | BD-505 | Vitest passed 2026-12-22 at 80c6db36 — filters entries by category chips across ALL and all 7 VFX_CATEGORIES · filters entries via live search box for "CW", "distortion", and "burn" |
| Live Trigger and Toggle Execution | `tests/unit/hud/vfxTab.test.ts`, `tests/unit/game/vfxPreview.test.ts`, `tests/browser/effectPreview.browser.test.ts` | Collex-i3x7.6 | Vitest passed 2026-12-23 at ecfb9d7a plus this commit — every button reaches an effect of the game · toggles send no command to the simulation · hero health and state unchanged |
| Completeness Verification Test | `tests/unit/engine/vfxRegistry.test.ts` | BD-506 | Vitest passed 2026-12-22 at 80c6db36 — completeness guard: registers all 14 ORBITAL_GLITCH_VARIANTS with direction and glitch profile · completeness guard: registers all core subsystem VFX IDs in their expected categories and modes |
