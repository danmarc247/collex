# Verification for terminal-dialogue

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Reveal | `tests/browser/dialogueTyping.browser.test.ts`, `tests/unit/audio/dialogueTicks.test.ts` | Collex-s7p1.1 | PASS (2026-12-22, aabcdafa+local) Combined letters, whitespace, audio clock limits, replacement and cancellation |
| Skip | `tests/browser/dialogueTyping.browser.test.ts` | Collex-s7p1.1 | PASS (2026-12-22, aabcdafa+local) Mandatory answers and paged talks stay on the same page |
| Reduced motion | `tests/browser/dialogueTyping.browser.test.ts` | Collex-s7p1.1 | PASS (2026-12-22, aabcdafa+local) No reveal on open and immediate completion on setting change |
