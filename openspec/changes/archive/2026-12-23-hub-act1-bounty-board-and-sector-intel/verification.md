| Scenario | Verification | Bead | Evidence |
| --- | Planned check in `tests/unit/sim/hubBounties.test.ts` | --- | --- |
| Bounties generated on shift start | `tests/unit/sim/hubBounties.test.ts` | `hub-act1-bounties` | Vitest passed 2026-12-22 at 80c6db36 — generates exactly 3 distinct shift bounties seeded by (seed, runCount) |
| Bounty completion awards payout | `tests/browser/hubStorage.browser.test.ts` | `hub-act1-bounties` | Vitest passed 2026-12-22 at 80c6db36 — a bounty counts real kills and pays once, also after a reload |
| Dossier displays active rare affixes | `tests/unit/hud/hubBountyPanel.test.ts` | `hub-act1-dossier` | Vitest passed 2026-12-22 at 80c6db36 — renders Sector 01 Threat Dossier: active Rare affixes, VULC-9 phase warnings, and rarity milestone |
| Dossier shows capstone boss warning | `tests/unit/hud/hubBountyPanel.test.ts` | `hub-act1-dossier` | Vitest passed 2026-12-22 at 781e7313 — renders Sector 01 Threat Dossier: active Rare affixes, VULC-9 phase warnings, and rarity milestone |
| Wing 2 checkpoint persists without a second travel control | `tests/unit/hud/hubBountyPanel.test.ts` and `tests/unit/sim/hubBounties.test.ts` | `hub-act1-deployment` | Vitest passed 2026-12-22 at 781e7313 — has no wing deploy buttons, because travel starts at the gate · round-trips valid HubBountiesState and rejects corrupted state · defaults deployment to Wing 1 and enables launching into unlocked checkpoints up to Wing 5 |
| Default deployment to Wing 1 | `tests/unit/sim/hubBounties.test.ts` and `tests/unit/hud/hubBountyPanel.test.ts` | `hub-act1-deployment` | Vitest passed 2026-12-22 at 781e7313 — defaults deployment to Wing 1 and enables launching into unlocked checkpoints up to Wing 5 · has no wing deploy buttons, because travel starts at the gate |
| Overlay opens with GSAP animation | `tests/browser/bountyFocus.browser.test.ts`, `tests/browser/hubStorage.browser.test.ts` | Collex-2d5 | PASS 2026-12-23 at 92017a1d plus new assertions. One GSAP tween opened the populated panel, every visible text element measured at least 12 CSS pixels and both Escape and outside click restored canvas focus. |
| Overlay closes on Escape | `tests/browser/bountyFocus.browser.test.ts` | `hub-act1-overlay` | Vitest passed 2026-12-22 at 29809a55 — Escape closes the bounty panel and restores the opener in the same event |

[Dispatch and bounty board at 1280 × 720](../../../../docs/engineering/media/decisions/dispatch.png)

## Integration evidence on 23 December 2026

At `614720f0` verification passed 5,096 unit, 907 Chromium and 104 Playwright
tests after resuming the preview stage on the original build. At `92017a1d`
with the additional dispatch tests, the six focused unit suites for bounties,
stash, bag and recovery passed 48 tests. Chromium passed 47 cases across
bounty focus, hub storage and character equipment. These include returned
focus, preset recovery, duplicate bounty claims and the buyback display.
