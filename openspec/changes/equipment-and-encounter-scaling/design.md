# Design

## Context

The current damage sheet gives an empty hand half of the baton base and applies 8% additive growth per character level after the first. Enemy damage grows 12% per level before armour. Reinforced Bulkhead unlocks at level 3 and restores 30 shield points a second in cover or after 15 stationary steps. Shielded hits still count as contact. The scripted player reads simulation markers and has no perception or control errors.

## Goals / Non-Goals

Preserve the combat loop, earned item benefits, early recovery and deterministic replays. Avoid forced deaths, difficulty that follows what the player equips, and hidden bonuses in the measurement. No balance change goes live before owner review.

## Decisions

Use shared curves keyed by encounter level and role. Compare matched fixtures at fixed level and seed before making a recommendation. Measure each attack from its warning through contact. Separate attacks from other sources and keep shield and health totals distinct. Capture first clears and replays with the same equipment. Compare normal reaction with deliberately missed warnings. Replay candidate curves in test data only.

Damage taken alone cannot prevent an indefinitely patient player from winning while dodging everything. Compare a visible minimum damage threshold on mandatory armour with a renewable shield whose recovery exceeds the maximum unarmed burst over time. The former needs a readable armour indicator and coverage of all skill and damage-over-time paths. The latter risks long stalemates and needs a proven bound on burst damage. Keep the existing route to lower level gear or add an explicit recovery source if that route is unavailable.

## Risks / Trade-offs

Longer fights can disguise low pressure. Keep timing and health evidence separate. A single bot cannot establish human difficulty. Require the owner's experience of warning clarity and challenge before integration. Keep unapproved candidates out of the shipped tuning and use the original curves as rollback.
