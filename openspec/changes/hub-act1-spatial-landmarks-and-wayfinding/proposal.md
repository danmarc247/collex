# Proposal: Outpost-04 (projection_sanctuary) Spatial Landmarks & Wayfinding

## Problem
Outpost-04 (`projection_sanctuary`) currently lacks clear visual landmarks, diegetic navigation cues, and distinct spatial organization. Players navigating from the central rotunda to service stations experience disorientation due to uniform lighting, missing floor conduit wayfinding strips, and lack of functional silhouettes and zone markers.

## Solution
Upgrade Outpost-04 spatial readability, landmarks, and diegetic wayfinding in `src/game/view/level/`:
1. Implement color-coded floor conduit wayfinding strips & stenciled zone markers radiating from central rotunda `@` to each service station (Merchant = sodium amber, Gaffer = neon magenta, Supervisor = ultraviolet, Proving Bay = arterial crimson, Warp Gate = industrial cyan).
2. Establish functional station silhouettes & overhead industrial lightboxes (instanced geometry, watertight black ceilings over walls/voids with zero model bleeding).
3. Render central rotunda Sector 01 Tactical Hologram Diorama with lightweight TSL wireframe/scanline shaders displaying 5 Sector 01 wings and current Boss threat status from ECS snapshot.
4. Add atmospheric hub micro-details: wet skylight rain streaks, subtle steam vents, and flickering fluorescent tubes synced to `flicker.ts` within draw-call/triangle budgets.
