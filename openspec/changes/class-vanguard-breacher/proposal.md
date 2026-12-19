# Proposal: Vanguard Breacher (Class 1)

## Problem

The game currently lacks distinct playable Rig Specializations or classes, leaving Unit K-04 with a generic loadout and no heavy ballistic plating, halberd/shotgun mastery, stagger & armor scaling, or shockwave ground-slam active ability.

## Proposal

1. **Vanguard Breacher Archetype & Stats (`vanguard-breacher`)**:
   - Add Playable Rig Specialization / Class 1: **Vanguard Breacher** featuring heavy ballistic plating (+45% armor, +25% stagger resilience, -15% move speed), shotgun and heavy halberd mastery, and a dedicated energy reservoir for heavy modules.
   - Implement the **Shockwave Ground-Slam** active skill: a heavy downward kinetic burst that damages shields, knocks back surrounding enemies within 6 meters, and triggers stun/stagger states.

2. **Visual Customization & Trim (`vanguard-breacher-visuals`)**:
   - Add rugged shoulder plating geometry and high-vis hazard visor trim to K-04's rig model when the Vanguard Breacher specialization is equipped.
   - Integrate WebGPU/TSL glowing hazard strips and impact flash reactions.

## Out of Scope

- Other Rig classes (Assassin, Cyber-Mage, Medic) — reserved for future changes.
- Multiplayer synchronization or server-side authoritative class selection (single-player core loop).

## Rules & Dependencies

- Follows all rules in [AGENTS.md](../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; renderer uses only `three/webgpu` and `three/tsl`; boots on `?forceWebGL=1`.
- No new external packages required (uses existing `koota`, `three/webgpu`, `three/tsl`).
