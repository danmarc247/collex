# Proposal: Combat Feel, Hitstop, and Telegraphs

## Problem
Combat impact currently lacks tactical feedback: melee and ranged hits freeze simulation for zero frames (no per-weapon hitstop), camera remains static on impact (no directional micro-kick), attack actions lack robust input buffering and dodge-cancel frames, and enemy/boss windups rely on generic animations without clear animated mesh-line telegraphs or reduced-motion options.

## Proposal
1. **Per-Weapon Hitstop & Camera Kick (`combat-feel`)**:
   - Add deterministic per-weapon hitstop freeze windows (e.g. 2–6 fixed steps) in `src/sim/systems/combat.ts` triggered on successful hits.
   - Implement directional micro-camera kick controllers in `src/game/view/camera/` responding to hit impulses with spring-damper decay.
2. **Input Buffering & Dodge-Cancel**:
   - Implement action input buffering (allowing next attack or dodge input within 8 frames before recovery ends) and explicit dodge-cancel windows during recovery frames.
3. **Animated Mesh-Line Telegraphs & Reduced Motion**:
   - Add readable animated mesh-line telegraph geometries (`THREE.LineSegments` / TSL lines) indicating enemy and boss attack cones/swings during windup.
   - Provide a player-configurable reduced-motion setting replacing dynamic camera kick and complex mesh-line flashes with high-contrast static indicator rings.

## Out of Scope
- New 3D weapon asset models or external sound packs.
- Multiplayer synchronization.

## Rules & Dependencies
- Follows all rules in [AGENTS.md](../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; renderer uses `three/webgpu` and `three/tsl`.
