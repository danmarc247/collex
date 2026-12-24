# Equipment projection verification

The three columns use the same poses. The middle and lower rows show a pneumatic cannon and tier III equipment on all three chassis. The field figure and the turntable have different proportions and weapon models.

![Bare and equipped chassis in play and in the character preview](../../../../docs/engineering/media/decisions/chassis.png)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Change equipment | `tests/browser/actors.browser.test.ts`, `tests/unit/view/heroChassisProfileVisuals.test.ts` | Collex-l1p7.1 | PASS at 6337f6c5. Five independent slots, tier changes, disposal, no uploads on unchanged equipment. |
| Empty hands and weapon swaps | `tests/browser/actors.browser.test.ts`, `tests/unit/hud/rigViewport.test.ts` | Collex-l1p7.2 | PASS at 6337f6c5. All five props, empty hand and neutral idle. |
| Respec with the same gear | `tests/unit/view/heroChassisProfileVisuals.test.ts`, `tests/unit/hud/rigViewport.test.ts`, `tests/browser/actors.browser.test.ts` | Collex-l1p7.3 | PASS at 6337f6c5. Distinct attachments with fixed equipment. |

Run `VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- actors.browser -t 'field and turntable'` to refresh this comparison. The field body has 14,448 triangles. With the largest set of attachments the combined figure stays below 15,000 and shares one material. Weapons use a separate prop material. Armor colors identify tier, not individual affix rolls. Owner review remains open.
