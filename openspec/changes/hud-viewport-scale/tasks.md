## 1. Scale function and setting

- [ ] 1.1 Failing unit tests `tests/unit/hud/viewportScale.test.ts`: the five worked sizes, the clamps, 1920x480, rounding, product clamp, compact thresholds
- [ ] 1.2 `src/game/hud/viewportScale.ts`: `hudViewScale`, `effectiveScale`, `isCompact`
- [ ] 1.3 Failing tests for the `uiScale` setting: default, old save, invalid value (extend `tests/browser/saveSettings.browser.test.ts`)
- [ ] 1.4 `state.ts`, `storage.ts`, `settings.ts`, `strings.ts`: the Interface scale select and the zod field with default

## 2. Applying it

- [ ] 2.1 Failing browser test `tests/browser/hudScale.browser.test.ts`: `--hud-scale`, `data-hud`, resize writes once per frame
- [ ] 2.2 `index.ts`: derive `--hud-scale` and `data-hud` on `resize`, one write per frame; wait until the other agent's `hud.css` edits have landed

## 3. No overlap

- [ ] 3.1 Failing browser test: region rectangles at 640x360, 1280x720, 1920x1080, 2560x1440, 3840x2160 and at text size 0.85 and 1.3, busiest state
- [ ] 3.2 Add `data-hud-region` to the eight panels; compact rules and region placement in `hud.css`
- [ ] 3.3 Dialog size caps and weapon-name ellipsis; failing test first for the 4K and 640x360 character screen

## 4. Review

- [ ] 4.1 Capture the HUD at the five sizes into `review/` and update the `character-screen` and `minimap-plus` capture steps that waited for this
- [ ] 4.2 Owner signs off the HUD at 640x360, 1920x1080 and 3840x2160
