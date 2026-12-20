# Design: Mechanics-Only In-Repo Game Wiki

- Each lemma in `docs/wiki/*.md` carries minimal YAML frontmatter (`id`, `title`, `category`, `order`, `summary`) so a future in-game Wiki modal can bundle or fetch the index directly without rewriting articles.
- Screenshots are refreshed only at milestone releases (not every build) to keep resource/git churn minimal.
- `scripts/wiki-check.ts` checks: valid frontmatter, zero broken relative links/images, WebP size cap (`<= 120 KB`), and zero forbidden terms (`class`/`classes`, external franchise names).
