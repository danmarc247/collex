# Proposal: Accessibility, Controller & HUD Polish

Implement full gamepad navigation across all HUD dialogs/shops/inventory, customizable keyboard & controller rebinding, WCAG AA contrast + >=12px text floor, colorblind-safe icons for tiers/ailments, and screen-reader ARIA live regions.

## Out of Scope
- Multiplayer support (disabled per GAME.md).
- Localization into non-English languages beyond basic i18n hooks.

## Packages & Asset Sources
- Uses `i18next@27.2.15`, `@fontsource/noto-sans@5.3.1`, `@axe-core/playwright@4.14.1` per AGENTS.md default picks. No new packages.
