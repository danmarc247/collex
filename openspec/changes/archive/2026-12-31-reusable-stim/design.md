## Context

The existing injector heals 45% over one second and cleanses poison.

## Goals / Non-Goals

Preserve the dose and gear stats. Remove the need to buy or collect charges.

## Decisions

Use fixed simulation steps. The manual and passive injector share one timer. Retain the legacy inventory field for reading old saves. Training borrows its own timer.

## Risks / Trade-offs

Long encounters can use multiple doses. Tests cover timing and refusal without cost.
