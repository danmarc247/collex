# Proposal: Combat Feel, Hitstop, and Telegraphs

## Problem
The shared event table covers impact timing. Directional camera kick, input buffering and accessible windup telegraphs also need coverage.

## Proposal
1. **Event hit-stop and camera kick**
   - Apply the shared event table in the game loop and keep fixed simulation steps unchanged.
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
