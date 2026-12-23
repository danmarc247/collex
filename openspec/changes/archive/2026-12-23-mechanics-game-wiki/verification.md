# Verification: mechanics-game-wiki

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Wiki check validates all lemma articles, links, and terminology rules | `tests/unit/workflow/wikiCheck.test.ts` | Collex-kmbd.3 | PASS 2026-12-22 at 52968d79 — npm run wiki:check validated nine pages and four WebP screenshots. All 21 guide tests passed, including negative cases for metadata, broken links, corrupt or oversized media and prohibited terms. |
