## Context

`scaleBinding.ts` writes `--hud-scale` on the HUD root. The root font size uses it, and so does anything sized in `em`. The character sheet is sized in `em` and already keeps its proportions at 4K. Skills that apply: `ui-input-accessibility`, `test-strategy`.

## Decisions

### Tokens multiplied by the scale, not CSS zoom

`zoom` on each dialog would scale borders and break the anchor and viewport arithmetic of the station panel. Sizing everything in `em` compounds in nested elements with smaller text. Tokens computed once on the HUD root avoid both.

### Spacing steps are those of DESIGN.md

`2xs` 2, `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 24, `2xl` 32 px at scale 1. DESIGN.md already names all but `2xs`. Existing values move to the nearest step. Hairlines stay at 1 px.

### Named dialog widths

`sm` 460 (death, pause), `side` 540 (stations), `md` 640 (settings, conversation), `lg` 720 (title), and `xl` 1040 (skill loadout). The station panel also stops at 880 px or 45% of the window, whichever is larger, so the scene beside it stays visible. The character sheet and world map keep their approved proportions.

### Risk

Larger padding costs height in small windows. Below scale 1 the tokens shrink with the text, and the tests cover 640x360.
