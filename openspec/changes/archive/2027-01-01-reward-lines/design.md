## Context

The level event carries both levels. The Zone boss dies before the clearance award spawns.

## Goals / Non-Goals

Use existing feedback slots without a new panel, clock or input. Count equipment that fell, including items left behind.

## Decisions

Read the same health and weapon scaling as combat. Store count and highest tier with the open run so an interrupted run keeps its tally. Include the clearance reward once when paying the boss. Emit a short notice at payout.

## Risks / Trade-offs

Older saves have no record of earlier drops. Counting starts with the first recorded drop.
