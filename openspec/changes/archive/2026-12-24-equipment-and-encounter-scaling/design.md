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

## Isolated trial after the beam correction

For a level L use p = clamp((L − 14) / 16, 0, 1). The current multipliers
are 1. In the trial, use attacker level for direct hits and player level
for recovery. Multiply ordinary and elite direct hits by 1 + 0.5p and
boss direct hits by 1 + 0.8p. When p is positive, cap the attacker level
passed to the existing hit limiter at the player level so higher-level
hits retain the warning-based limits. Multiply overshield regeneration
and kinetic siphon gain by 1 − 0.7p.

For the Sovereign only, test 75 recovery steps between specials instead
of 90 and multiply ring and beam damage by 2.35 before rounding and
applying the boss curve. Keep HP and windups unchanged. The core opens
at zero health. The third phase cannot add offensive pressure after that.

The candidate remains outside the game. It increased rifle fight length
and still let every equipped character ignore the finale warnings and win.
Recheck warning floors and human readability before integrating any successor.

## Outcome

The trial was compared with the current numbers in
[equipment-scaling.md](../../../../docs/engineering/equipment-scaling.md) and is
not adopted. The owner decided on 23 December 2026 that the finale keeps its
difficulty until they have played it. No curve is added to the game, so the
task that would have built one is removed.

The owner's wish that the Pale Sovereign be the hardest fight is not met by
the measurement: ignoring the warnings costs more health at Frost Monolith
than in the finale. The wish is not dropped. It moved to Collex-zepq, because
only the owner's own play can say how much harder the finale should be. The
spec here holds what is measured today.

The campaign run on the current code stays open as task 2.3.
