# Verification: Sector Clearance and Boss Summoning

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Initial clearance state | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying initial hostiles and 0% clearance |
| Defeated hostile update | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying remaining hostiles and clearance pct update |
| Straggler pings active | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying minimap coordinates published for <= 5 hostiles |
| Telegraph triggers on zero hostiles | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying 120-step telegraph countdown on zero hostiles |
| Telegraph completion spawns boss | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying boss spawn after telegraph completion |
| Spawn tile at sufficient distance | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying spawn tile >= 8m from K-04 |
| Fallback spawn tile in small room | Planned unit test (`sectorClearance.spec.ts`) | bd-1 | Automated test verifying farthest walkable tile fallback |
| Exit locked during clearance | Planned browser test (`sectorClearance.browser.ts`) | bd-1 | Browser test verifying exit gate remains locked |
| Exit unlocked upon boss defeat | Planned browser test (`sectorClearance.browser.ts`) | bd-1 | Browser test verifying exit gate unlocks on boss defeat |
| Clearance gauge rendering | Planned browser test (`bossHud.browser.ts`) | bd-2 | Browser test verifying >= 12px clearance gauge display |
| Transition to Boss HP banner | Planned browser test (`bossHud.browser.ts`) | bd-2 | Browser test verifying HUD transition to Boss HP banner |
| Full sector clearance flow e2e | Planned e2e test (`sectorClearance.e2e.ts`) | bd-2 | Playwright test running full clearance and boss summon workflow |
