# Design: Honest item and skill numbers

Skills: `game-systems`, `ui-input-accessibility`, `test-strategy`.

## Decision: the simulation exports a pure preview

`previewLoadout(state, equipped)` returns the final values for any set of equipped items without changing state. The sheet calls it with the real set, the comparison with one item exchanged, the tooltip per skill. A second formula in the HUD would drift again; that is the present fault.

`buildCombatProfileViewModel` exists without a caller. Check whether it can sit on top of the preview; otherwise delete it.
