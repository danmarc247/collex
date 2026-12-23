## Decision: sub-linear scale, not a straight ratio

- **Linear (`min(w/1280, h/720)`).** 640x360 gives 0.5, so the 14 px base becomes 7 px: unreadable. 4K gives 3.0 (42 px base), larger than anyone wants.
- **CSS `clamp()` on viewport units only.** Cannot round, cannot be tested as a pure function, cannot combine with the player setting.
- **Exponent 0.6 with clamps (chosen).** Small screens shrink less than they are smaller, large screens grow less than they are larger. The floor 0.8 keeps the base font at 11.2 px; the ceiling 2.0 stops at 28 px. The result is rounded to 0.1 so a resize drag does not change the layout on every pixel.

## Decision: compact layout by logical size

The test is the viewport divided by the scale (`w / s_eff`, `h / s_eff`), not the raw pixels. That way a player who raises text size on a 1280x720 screen gets the compact layout when the panels would otherwise collide.
