## Context

See [AGENTS.md](../../../AGENTS.md). Apply game-systems, ui-input-accessibility, test-strategy and verify-game. Build on the Outpost IV fixes in 662e2cc8. Coordinate optional item fields with the signature relic work before editing saves.

## Goals / Non-Goals

Preserve the value of loot found in play and prevent trade loops. Keep Outpost II working. No engine changes.

## Decisions

Persist optional numeric sale and scrap ceilings in src/sim/items and save schemas. A bought flag loses the price paid and the original tier. Compute limits once on acquisition or before the first improvement and never relax them. Share one valuation function between transactions and src/game/hud.

Use src/sim/economy/outpostServices catalogs for availability, costs and descriptions. Move IV dispatch into shared handlers before wiring III and V. Validate location, standing, level, target, capacity, Friction and payment before mutation. Keep the standard calibration at IV. Test through step and real panel clicks.

## Risks / Trade-offs

Agree on Scrip equivalents and rounding for non-Scrip and mixed costs before implementing caps. Verify a normal route to positive Friction before enabling V. If unreachable, record the missing step for a design decision. Keep trial changes pending owner review.
