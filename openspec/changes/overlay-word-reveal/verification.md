# Verification: Overlay texts appear word by word

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Entering a Zone | `tests/browser/wordReveal.browser.test.ts` | Collex-1sis | Vitest passed 2026-12-23 on 4209d5e8 plus this commit — words appear one after another, box height unchanged · story lines use it |
| Quicker than a conversation | `tests/browser/wordReveal.browser.test.ts` | Collex-1sis | Vitest passed 2026-12-23 on 4209d5e8 plus this commit — a line is complete sooner than the same line in a conversation |
| Several texts at once | `tests/browser/wordReveal.browser.test.ts` | Collex-1sis | Vitest passed 2026-12-23 on 4209d5e8 plus this commit — a long text speeds up, and a second text waits for the first |
| One tone per word | `tests/browser/wordReveal.browser.test.ts`, `tests/unit/audio/dialogueTicks.test.ts` | Collex-1sis | Vitest passed 2026-12-23 on 4209d5e8 plus this commit — one tone each · a text that is taken away falls silent · above the typing ticks, below a menu click |
| Hidden HUD | `tests/browser/wordReveal.browser.test.ts` | Collex-1sis | Vitest passed 2026-12-23 on 4209d5e8 plus this commit — a covered text waits in silence · a story line keeps its time |
| Reduced motion on | `tests/browser/wordReveal.browser.test.ts` | Collex-1sis | Vitest passed 2026-12-23 on 4209d5e8 plus this commit — reduced motion shows the text at once and stays silent |
