# Verification for ui-color-roles

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Every role has both values | `tests/unit/game/colorRoles.test.ts` | Collex-54gp.1 | PASS (2026-12-23) Same colour roles in both skins |
| Direct colours are rejected | `tests/unit/game/colorRoles.test.ts` | Collex-54gp.4 | PASS (2026-12-23) No direct colour in the interface styles in scope |
| Panels follow the skin | `tests/browser/colorRoles.browser.test.ts` | Collex-54gp.5 | PASS (2026-12-23) Merchant, pause and calibration bench |
| Bag and world agree | `tests/unit/game/colorRoles.test.ts` | Collex-54gp.2 | PASS (2026-12-23) Six tiers equal `TIER_COLORS` |
| Contrast of both skins | `tests/unit/game/colorRoles.test.ts` | Collex-54gp.1 | PASS (2026-12-23) 4.5 to 1 and 7 to 1 on base and raised surfaces |
| Signature in both skins | `tests/browser/colorRoles.browser.test.ts` | Collex-54gp.5 | PASS (2026-12-23) The title logo computes to Bodoni Moda in both |
| Colour split of the glitch | `tests/unit/game/colorRoles.test.ts` | Collex-54gp.6 | PASS (2026-12-23) The loader draws crimson and cyan |
| Configurator respects skinTokens CSS variables and custom skill category provider | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | Collex-54gp.3 | PASS (2026-12-23) Colours from the `--ui-*` roles, custom provider listed |
| Live hotbar updates immediately and persists across save and reload | `tests/unit/hud/skillLoadoutConfigurator.test.ts`, `tests/unit/hud/skillLoadoutWiring.test.ts` | Collex-54gp.3 | PASS (2026-12-23) Behaviour unchanged |

The owner can judge both skins through Debug, REVIEW, Collex-zyyb. Pictures before and after are in `docs/engineering/media/decisions/color-roles.jpg`.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/colorRoles.browser.test.ts`
- `tests/unit/game/colorRoles.test.ts`
- `tests/unit/hud/skillLoadoutConfigurator.test.ts`
- `tests/unit/hud/skillLoadoutWiring.test.ts`

Existing review captures include [Skin comparison](../../../../docs/engineering/media/decisions/color-roles.jpg).

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
