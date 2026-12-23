## Decisions

**Package behind one adapter.** Only `src/sim/level/scatterAdapter.ts` imports `@homie-rocks/scatter`. It exports three small types the generator uses: `Claimed` (a register of discs), `Route` (a polyline with a half-width) and `Spacing` (a grid broadphase). The package is 0.1.0 with one release, so the adapter is the exit: if the owner or a later audit rejects the package, the same three types are written in about 150 lines (disc list, point-to-segment distance, uniform grid) and no other file changes. A contract test runs against the adapter, not against the package, for this reason.

**Metres, not cells.** The generator thinks in square grid cells (`addProp(kind, cx, cy)`), the world is hexes of 0.62 m circumradius. Keep-outs are in metres on the XZ plane (`hexToWorld`), so a 2.4 m lane means the same on any grid. The existing `canBlock` check (no solid prop may cut a walkable ring) stays as the last guard because it protects connectivity, which distance alone cannot.

**Same stream, fixed draw order.** The step draws from the existing `decoration` stream, in the order: camera posts, per room (wall banks, telescreens, islands, loose bits) in room id order, red barrels. The order is written in `scatterTuning.ts` as a comment and tested by a golden hash, so a later edit that moves a draw is visible.

**Budget trims by class, not at random.** When a sector is over budget, loose litter goes first, then island clusters, then wall clutter; within a class the props placed last go first. That keeps the result deterministic and keeps the scene readable (the landmarks of a room are placed first and trimmed last).
