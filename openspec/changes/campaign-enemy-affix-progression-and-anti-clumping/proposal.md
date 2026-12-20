# Proposal: Campaign Enemy 12-Affix Progression, Level-Gated Affix Counts & Spatial Anti-Clumping

## Summary
Implement a mathematically rigorous campaign enemy affix system featuring 12 distinct hard-sci-fi affixes (`ENEMY_AFFIX_POOL`), level-gated affix schedules for rare and common units, campaign boss affix immunity, deterministic spatial anti-clumping rules, and compact overlay nameplate telemetry. All simulation logic resides in `src/sim/systems/enemyAffixes.ts` adhering strictly to zero randomness, zero time dependencies, and zero Three.js/DOM references.

## Problem Statement
Campaign combat lacks elite differentiation and tactical spacing. Without level-gated affix scaling and spatial separation constraints, enemies cluster tightly and overwhelm players with chaotic overlapping modifiers.

## Proposed Changes
1. **12 Distinct Hard-Sci-Fi Enemy Affixes**: Define `ENEMY_AFFIX_POOL` with exactly 12 entries (`thermal_slag`, `coolant_leak`, `arc_capacitor`, `overclocked_servos`, `reactive_plating`, `shield_projector`, `kinetic_suppressor`, `split_volley`, `signal_jammer`, `vampiric_siphon`, `phase_flicker`, `volatile_core`).
2. **Campaign Boss Exemption**: Campaign Zone Bosses and Finale Bosses receive `0` affixes unconditionally.
3. **Rare Enemy Level-Gated Affixes**:
   - Lv 1–9: `0` affixes
   - Lv 10–19: exactly `1` random affix
   - Lv 20–29: `1` or `2` distinct random affixes (zero duplicates)
   - Lv 30+: always `2` or `3` distinct random affixes (zero duplicates)
4. **Common (Non-Rare) Enemy Level-Gated Affixes**:
   - Lv 1: `0` affixes
   - Lv 2–14: low chance (`4%–9%`) of `1` affix
   - Lv 15–29: infrequent chance (`10%–14%`) of strictly at most `1` affix
   - Lv 30+: infrequent chance (`~14%`) of `1` affix, very rare chance (`~2.5%`) of `2` distinct affixes (zero duplicates)
5. **Spatial Anti-Clumping Guard**: Enforce deterministic spatial separation (`>= 8.0 m` between affixed common units and at most `2` affixed units within any `10.0 m` neighborhood, prioritizing rare over common).
6. **Pure Simulation & Nameplate Telemetry**: Implement pure functions in `src/sim/systems/enemyAffixes.ts` producing compact affix strings for overlay nameplate rendering.

## Capabilities Touched
- `enemy-affix-progression`

## Impact & Verification
- Adds robust unit tests in Node covering all schedules, boss exemptions, duplicate prevention, and spatial clustering constraints.
- Validates successfully via `npx openspec validate campaign-enemy-affix-progression-and-anti-clumping --strict`.
