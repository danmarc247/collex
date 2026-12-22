# Verification: Debug Menu VFX Catalog and Live Triggers

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry Structure Loaded | `tests/unit/engine/vfxRegistry.test.ts` | BD-501 | Vitest passed 2026-12-22 at 80c6db36 — exposes all 7 VFX categories and valid metadata on every entry without duplicate IDs |
| Mode Classification | `tests/unit/engine/vfxRegistry.test.ts` | BD-501 | Vitest passed 2026-12-22 at 80c6db36 — exposes all 7 VFX categories and valid metadata on every entry without duplicate IDs |
| Orbital Glitch Presence | `tests/unit/engine/vfxRegistry.test.ts` | BD-502 | Vitest passed 2026-12-22 at 80c6db36 — completeness guard: registers all 14 ORBITAL_GLITCH_VARIANTS with direction and glitch profile |
| Ailment Glow Inspection | Planned check in `tests/unit/engine/vfxRegistry.test.ts` | BD-503 | `npx vitest run vfxRegistry` |
| Combat Burst Trigger | Planned check in `tests/unit/engine/vfxRegistry.test.ts` | BD-503 | `npx vitest run vfxRegistry` |
| Boss Telegraph Presence | Planned check in `tests/unit/engine/vfxRegistry.test.ts` | BD-504 | `npx vitest run vfxRegistry` |
| Environment Micro FX Presence | Planned check in `tests/unit/engine/vfxRegistry.test.ts` | BD-504 | `npx vitest run vfxRegistry` |
| Category Filtering and Search | `tests/unit/hud/vfxTab.test.ts` | BD-505 | Vitest passed 2026-12-22 at 80c6db36 — filters entries by category chips across ALL and all 7 VFX_CATEGORIES · filters entries via live search box for "CW", "distortion", and "burn" |
| Live Trigger and Toggle Execution | `tests/unit/hud/vfxTab.test.ts` | BD-505 | Vitest passed 2026-12-22 at 80c6db36 — dispatches collex:vfx-preview and invokes controller listener on TRIGGER · handles TOGGLE states, active badge, apply_ailment command, and CLEAR ALL TOGGLES |
| Completeness Verification Test | `tests/unit/engine/vfxRegistry.test.ts` | BD-506 | Vitest passed 2026-12-22 at 80c6db36 — completeness guard: registers all 14 ORBITAL_GLITCH_VARIANTS with direction and glitch profile · completeness guard: registers all core subsystem VFX IDs in their expected categories and modes |
