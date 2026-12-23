## 1. Bindings model

- [x] 1.1 Failing unit tests `tests/unit/bindings.test.ts`: defaults, schema (bad code, empty, more than 3, missing action), conflict logic (swap, replace, replace blocked, same action twice), reserved inputs, reset, key labels
- [x] 1.2 `src/engine/bindings.ts`: schema, defaults, conflict and reset functions, labels
- [x] 1.3 Failing unit test for `createInput`: `setBindings` live change, pad table as data, capture swallows the press
- [x] 1.4 `src/engine/input.ts`: `setBindings`, `capture`, pad table as data

## 2. Settings and persistence

- [x] 2.1 Failing tests: round trip, bad entry, old settings (`tests/browser/saveSettings.browser.test.ts`)
- [x] 2.2 `state.ts`, `storage.ts`, `game.ts`: `bindings` and `padBindings` with defaults, applied on load and on change

## 3. Controls tab

- [x] 3.1 Failing browser tests `tests/browser/controls.browser.test.ts`: rows, capture, cancel, timeout, conflict choices, locked inputs, reset, accessible names, live region, unknown pad layout
- [x] 3.2 `src/game/hud/controlsScreen.ts` and `controls.css`; tab in `settings.ts`; strings in `strings.ts`; uses `menu-screen-stack` for the conflict and reset confirm screens (built; controls.browser.test.ts)

## 4. Accessibility check

- [x] 4.1 Add `@axe-core/playwright@4.14.1` as a devDependency (already installed)
- [x] 4.2 Failing then passing `tests/e2e/a11y.spec.ts`: 7 screens, 2 sizes, fail on serious or critical, report the rest; fix the findings it reports
- [x] 4.3 Owner signs off the Controls tab (approved by the owner on 23 Dec 2026 as built)
