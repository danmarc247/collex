# Design

## Context

The current damage sheet gives an empty hand half of the baton base and applies 8% additive growth per character level after the first. Enemy damage grows 12% per level before armour. Reinforced Bulkhead unlocks at level 3 and restores 30 shield points a second in cover or after 15 stationary steps. Shielded hits still count as contact. The scripted player reads simulation markers and has no perception or control errors.

## Goals / Non-Goals

Preserve the combat loop, earned item benefits, early recovery and deterministic replays. Avoid forced deaths, difficulty that follows what the player equips, and hidden bonuses in the measurement. No balance change goes live before owner review.

## Decisions

Use shared curves keyed by encounter level and role. Compare matched fixtures at fixed level and seed before making a recommendation. Measure each attack from its warning through contact. Separate attacks from other sources and keep shield and health totals distinct. Capture first clears and replays with the same equipment. Compare normal reaction with deliberately missed warnings. Replay candidate curves in test data only.

Use a small matched comparison with the usual mortal player that takes some hits. A skilled player who evades every attack may win without gear. Do not introduce any equipment gate, minimum damage threshold or mechanic to force a loss. Check the early route and recovery independently. Prefer a few shared curves over per-enemy overrides.

## Risks / Trade-offs

Longer fights can disguise low pressure. Keep timing and health evidence separate. A single bot cannot establish human difficulty. Require the owner's experience of warning clarity and challenge before integration. Keep unapproved candidates out of the shipped tuning and use the original curves as rollback.
