## Decision

A small table in `lights/keyTints.ts` holds a colour, its share in the light and a strength factor. A tileset without an entry keeps the sodium lamp with an 18% pull towards its accent.

Changing the floor tints instead was rejected. They are already near black, and darker floors would still reflect the same lamp. A stronger post grade was rejected because it would also tint the hero, enemies and loot colours.

## Risk

Attack warnings are red and Polarized Prism gets a red light. Its share stays at 45%, and `markerContrast.browser.test.ts` measures the outline of every warning shape against the lit colour of each changed floor.

Skills: `look-and-lighting`, `test-strategy`.
