## Context

The finale clip at 17f23f44 shows simultaneous rewards competing for space.

## Goals / Non-Goals

Preserve dialogue priority and individual pickups. Leave drop rates and other fights unchanged.

## Decisions

Use the existing conversation state to hide the pickup list while the closing lines are open. Give the rewards their own grid above the dock. The existing world-space banner spacing separates the four banners at both tested resolutions. Round the interpolated texture layer before sampling so a rarity banner cannot display the preceding victory text. Keep the existing combat text toggle and level-event cleanup.

## Risks / Trade-offs

Check the grid with nearby enemies so combat styles cannot move the buttons off screen. Verify that pending banners disappear on departure even if the closing lines are still open. Extreme camera angles and longer localized names still need visual review.
