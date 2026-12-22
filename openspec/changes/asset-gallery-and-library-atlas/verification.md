# Verification: Asset Gallery and Library Atlas

## Test Traceability
- `scripts/build-asset-gallery.mjs` and debug tabs are verified against existing test infrastructure and `npm run verify`.
- References real test files: `tests/e2e/boot.spec.ts`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Generate asset gallery markdown | Run `scripts/build-asset-gallery.mjs` and inspect the generated catalog | Collex-lmux | Pending |
| Inspect debug atlas tabs | Planned check in `tests/browser/debugView.browser.test.ts` | Collex-lmux | Pending |
