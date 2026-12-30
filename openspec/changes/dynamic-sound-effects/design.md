## Decisions

- **One graph.** `src/engine/audio/effects/chain.ts` adds a fixed set of shared nodes to the existing graph: two low-passes, four phaser stages, one dark way for sounds behind walls and one two-line echo. No sound brings a node of its own.
- **Pure state.** `effects/state.ts` turns place, openness, health, menu, halt, Friction and running sweeps into target values. `effects/director.ts` moves the nodes there with time constants, so nothing clicks.
- **Ways through the graph.** `clean` for warnings, voices, interface, the plain hit on the player and boss entrances. `world` for everything with a place. `behind` for the same behind a wall. `broken` also feeds the echo.
- **Place.** One table row per tileset for wetness, darkness, lateness and failing signal (`placeAir.data.ts`). Openness comes from the size of the room the player is in.
- **Tiers.** `minimal` has none of it and keeps the plain room. `low` leaves out the phaser. `mid` and higher have everything. Ways that a tier does not use are disconnected.
- **Calm settings.** With Reduce flashing or Reduced motion nothing sweeps, and the echo is half as loud.
- **Faults.** The sound reads the same clocks and the same random numbers as the shaders. The nearest place wins, at most one starts every half second, up to 13 m away.
- **Volume.** The effects slider also sets the level of the ways into the effects.

## Risks

- Processor cost on weak machines: measured per tier before the change is closed, and a tier loses effects if it goes over the limit.
- A filter that closes with low health could hide a warning: warnings do not pass it.
