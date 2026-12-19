## Decision: the title wordmark is a mark beside the Bodoni text, until the owner says otherwise

`kinetic-editorial-ui` specifies the `.logo` in Bodoni Moda with a character-by-character reveal. A hairline wordmark in straight segments is a different voice (clinical, ref-11) than the editorial serif.

- **Replace the Bodoni logo.** Cleaner, but it overrides a look the owner already approved and breaks the reveal spec.
- **Mark above, Bodoni text stays (chosen default).** The 24-grid symbol sits where `.wave-glyph` is; the wordmark ships in the review sheet only. The owner can then pick: keep, swap, or use the wordmark in the loading screen.

## Decision: one table, one builder

Glyphs reuse `IconData` and `buildIcon` of `itemIcons.ts`. A second drawing system would drift from the item set. The wordmark uses a wider viewBox (`0 0 144 24`) and is the only glyph that is not 24 by 24.

## Legibility test at 24 px

Visual judgement does not repeat. The browser test rasterises each redrawn icon on a 24 by 24 canvas and checks ink coverage and distinctness from its siblings (see spec). It cannot say that an icon looks good; the owner's sign-off does.
