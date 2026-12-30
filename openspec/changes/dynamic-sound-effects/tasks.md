## 1. State
- [x] 1.1 Add the pure functions for place, distance, health, halts, Friction and sweeps with tests
- [x] 1.2 Feed them health, room size, walls and calm settings from the game (depends: 1.1)

## 2. Sound graph
- [x] 2.1 Add the shared filter, phaser, dark way and broken echo to the existing graph, chosen by tier (depends: 1.1)
- [x] 2.2 Play steam, sparks and short circuits at their place, in step with the picture (depends: 2.1)

## 3. Close
- [x] 3.1 Test in a real audio context that nothing clicks, no node is added per sound and warnings stay the same with and without effects (depends: 1.2, 2.1)
- [x] 3.2 Measure the processor cost on every tier and the level of warnings in a full fight (depends: 3.1)
  - Measured; warnings do not reach the 3 dB of the spec yet (see `verification.md`), so the change is not ready to archive.
- [ ] 3.3 Add a REVIEW jump and a listening file through all states with their names (depends: 2.2, 3.1)
