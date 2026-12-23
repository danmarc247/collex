# Verification for terminal-dialogue

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Reveal | `tests/browser/dialogueTyping.browser.test.ts`, `tests/browser/dialogueVoice.browser.test.ts` | Collex-s7p1.1 | PASS (2026-12-22, 722cc19e+local) Printed graphemes trigger speaker syllables and playback stops with the reveal. |
| Skip | `tests/browser/dialogueTyping.browser.test.ts` | Collex-s7p1.1 | PASS (2026-12-22, aabcdafa+local) Mandatory answers and paged talks stay on the same page |
| Reduced motion | `tests/browser/dialogueTyping.browser.test.ts` | Collex-s7p1.1 | PASS (2026-12-22, aabcdafa+local) No reveal on open and immediate completion on setting change |

Owner review 16 on 23 December 2026 — Playtest pending. Check the conversation cursor, Skip button and typing sound.
