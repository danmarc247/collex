# Verification for dialogue-voices

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Returning operator | `tests/unit/audio/dialogueVoice.test.ts` | Collex-ed73.1 | PASS (2026-12-22, 8263c183+local) All 29 named identities have distinct output and operator aliases agree. |
| Page playback | `tests/browser/dialogueTyping.browser.test.ts` | Collex-ed73.1 | PASS (2026-12-22, 8263c183+local) Chromium switches voices and skips stage directions. |
| Reveal ends | `tests/browser/dialogueVoice.browser.test.ts`, `tests/browser/dialogueTyping.browser.test.ts` | Collex-ed73.2 | PASS (2026-12-22, 8263c183+local) Chromium renders one syllable per burst and silence within 5 ms of cancellation. Skip, reduced motion and disposal stop reveal. |
