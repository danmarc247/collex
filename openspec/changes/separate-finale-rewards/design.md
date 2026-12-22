## Context

The finale clip at 17f23f44 shows simultaneous rewards competing for space.

## Goals / Non-Goals

Preserve dialogue priority and individual pickups. Leave drop rates and other fights unchanged.

## Decisions

Use the existing talk visibility signal. Reserve space for item labels first and stagger transient banners when projected bounds intersect. Respect combat text settings. Clear delayed banners on zone exit.

## Risks / Trade-offs

Staggering extends feedback. Check delayed banners against rapid pickup and departure to prevent stale messages.
