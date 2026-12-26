## Context

The shared feed previously omitted idle ordinary enemies and the overlay painted threats, pack counts and the last survivors.

## Goals / Non-Goals

Keep fog, zoom, navigation and last-hostile guidance. Never reveal enemy positions on the large map.

## Decisions

Reuse the existing scan. Draw local hostiles on radar with the existing visibility rules. Filter every enemy source at the overlay, including its legend.

## Risks / Trade-offs

Avoid duplicate marks and extra world queries. Test the same enemy data with both painters.
