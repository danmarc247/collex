## Decisions

**The ring is computed, not chosen by eye.** From a camera at pitch p, a point on a plane d metres below the floor appears where the floor point `d / tan(p)` metres farther along the view direction would. The lowest pitch in play is `pitchMin` = 36 degrees (`src/game/camera.ts`), the plane is 9.5 m down: 9.5 / tan(36 degrees) = 13.1 m. The ring is that, plus 2.9 m of margin, rounded: 16 m. A unit test recomputes it from the camera constants, so a change to either forces a review of the ring.

**Mask texture, not geometry with a hole.** The terrain outline is irregular. A hole in the plane would need a triangulation per level. A low-resolution distance texture (R8, 2 m texels, about 13 KB for a sector) turns the rule into one smoothstep in the cloud shader. Each texel stores the smallest distance from any point of the texel to a floor or wall cell (a conservative value), so quantisation can only make the ring larger, never smaller.

**Fade in over 10 m.** 16 to 26 m, so the edge of the ring does not read as a line. Inside 16 m the mask is exactly 0, and the cloud node branches on it so black pixels cost nothing.

**Keep the existing look, cut its cost.** The piers (hex prisms with lit window strips) and the 8 colour modes already in `undercity.ts` are kept; the cloud warp loses two noise reads (a cheap sine warp replaces them) and the pier count drops from 72 to 48 because only the far field shows them.

**Shafts are 2 crossed quads.** One additive instanced mesh, at most 3 instances, 4 triangles each, so a shaft reads from any camera azimuth without a volume shader. The ref-03 searchlight is the model: one or two per sector, never a forest.
