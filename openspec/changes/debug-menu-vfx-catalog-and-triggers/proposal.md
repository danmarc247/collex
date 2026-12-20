# Proposal: Debug Menu VFX Catalog and Live Triggers

Establish the permanent architectural invariant that all visual effects in Collex must be registered in an authoritative registry (`src/engine/vfxRegistry.ts`) and live-triggerable or toggleable via the in-game Debug Menu (`Tab` / `F9`).

## Purpose & Background
As Collex expands its visual effects portfolio (orbital glitch transition variants, ailment glows, hit/crit bursts, boss telegraphs, calibration sparks, and hub micro-FX), testing and debugging individual effects requires centralized inspection and direct live-triggering. This change establishes the authoritative VFX debug catalog and integrates it into the Swiss-brutalist Debug Menu.

## Proposed Solution
1. Create `src/engine/vfxRegistry.ts` defining all registered visual effects across 7 categories with mode (`trigger` or `toggle`), descriptions, and reduced motion safety flags.
2. Build `src/game/hud/debug/vfxTab.ts` rendering filter chips, search functionality, and interactive trigger/toggle buttons with `>= 12px` typography.
3. Establish a permanent completeness unit test verification guard ensuring no future visual effect is omitted from the registry.
