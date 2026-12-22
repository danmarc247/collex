| Scenario | Verification | Bead | Evidence |
| --- | Planned check in `tests/unit/sim/hubBounties.test.ts` | --- | --- |
| Bounties generated on shift start | `tests/unit/sim/hubBounties.test.ts` | `hub-act1-bounties` | Vitest passed 2026-12-22 at 80c6db36 — generates exactly 3 distinct shift bounties seeded by (seed, runCount) |
| Bounty completion awards payout | `tests/browser/hubStorage.browser.test.ts` | `hub-act1-bounties` | Vitest passed 2026-12-22 at 80c6db36 — a bounty counts real kills and pays once, also after a reload |
| Dossier displays active rare affixes | `tests/unit/hud/hubBountyPanel.test.ts` | `hub-act1-dossier` | Vitest passed 2026-12-22 at 80c6db36 — renders Sector 01 Threat Dossier: active Rare affixes, VULC-9 phase warnings, and rarity milestone |
| Dossier shows capstone boss warning | `tests/unit/hud/hubBountyPanel.test.ts` | `hub-act1-dossier` | Pending — Verify that the tactical silhouette is visible. Related check at 80c6db36 — renders Sector 01 Threat Dossier: active Rare affixes, VULC-9 phase warnings, and rarity milestone |
| Checkpoint deployment option unlocked | `tests/unit/hud/hubBountyPanel.test.ts` | `hub-act1-deployment` | Pending — The live bounty board has no Wing 2 selector. Travel starts at the gate. Related check at 80c6db36 — has no wing deploy buttons, because travel starts at the gate |
| Default deployment to Wing 1 | `tests/unit/sim/hubBounties.test.ts` | `hub-act1-deployment` | Pending — The model defaults to Wing 1. The live board has no wing selector. Related check at 80c6db36 — defaults deployment to Wing 1 and enables launching into unlocked checkpoints up to Wing 5 |
| Overlay opens with GSAP animation | Planned check in `tests/unit/sim/hubBounties.test.ts` | `hub-act1-overlay` | Playwright test result |
| Overlay closes on Escape | Planned check in `tests/unit/sim/hubBounties.test.ts` | `hub-act1-overlay` | Playwright test result |
