# Design: Honest item and skill numbers

Skills: `game-systems`, `ui-input-accessibility`, `test-strategy`.

## Decision: the simulation exports a pure preview

`previewLoadout(state, equipped)` returns the final values for any set of equipped items without changing state. The sheet calls it with the real set, the comparison with one item exchanged, the tooltip per skill. A second formula in the HUD would drift again; that is the present fault.

`buildCombatProfileViewModel` exists without a caller. Check whether it can sit on top of the preview; otherwise delete it.

## Decision: prices and refusals in one module

`src/game/hud/prices.ts` returns an offer (cost and reason of refusal) for each bench and vendor action. It calls the cost functions and rarity limits of the simulation. The panels only show offers, so a new bench needs no price rule of its own. A test runs the reforge offer against the furnace for every rarity and level.

Rows with one price show a price tag beside the button. Rows with several buttons show price and reason as one text line, because two tags do not fit beside them.
