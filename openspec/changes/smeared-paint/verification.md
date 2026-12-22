# Verification for smeared-paint

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Old settings | `tests/unit/game/paintDecaySetting.test.ts` | Collex-n8q | PASS 2026-12-22 at 1952c81a — Old options defaulted to permanent and all three lifetimes round-tripped independently. |
| Menu texts | `tests/browser/hud.browser.test.ts` | Collex-n8q | PASS 2026-12-22 at 1952c81a — The Gameplay select showed FLOOR PAINT and all three lifetime texts and dispatched their settings patches. |
| Default | `tests/browser/hud.browser.test.ts`, `tests/unit/sim/paintDecay.test.ts`, `tests/e2e/paint-decay.spec.ts` | Collex-n8q | PASS 2026-12-22 at 1952c81a — The initial menu selected permanent and the reference simulation started with zero expiry steps. |
| Mid-level change | `tests/unit/sim/paintDecay.test.ts`, `tests/e2e/paint-decay.spec.ts` | Collex-n8q | PASS 2026-12-22 at 1952c81a — After selecting fast, the current arena retained its burst through 3660 ticks. Entering the hub made a fresh burst expire. |
| Ten minutes with off | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — All cells matched after 36000 fixed steps and no expiry event appeared |
| No memory when off | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — The permanent grid had no born array and the 148-square fast grid held 21904 Uint32 timestamps |
| Existing goldens | `tests/unit/level/level.test.ts`, `tests/unit/sim/determinism.test.ts`, `tests/unit/sim/killSplatEvent.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Level hashes matched the existing fixture and seeded simulation replays plus the five-kill grid and random sequence matched |
| Rewrite resets | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Writing the same foam at ticks 600 and 3000 delayed expiry until the first eligible slice after 6600 |
| Void stays | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Void survived 100000 fast expiry updates without an event |
| Movement effect ends | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Holding the player on the same cell produced dry speed after expiry while permanent ochre gave a 0.6 speed ratio |
| Snapshot count | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — The snapshot lost exactly nine painted cells after the expiry sweep |
| Worked example, fast | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Cell 1000 written at 600 survived through 4239, then emitted its former foam ID and coordinates on tick 4240 |
| A splat dissolves within one second | `tests/unit/sim/paintDecay.test.ts`, `tests/e2e/paint-decay.spec.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Nine cells remained until tick 4200 and cleared by 4259. A production Chromium burst also cleared within the fast window |
| Cap | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Three hundred due cells cleared in ascending batches of 128, 128 and 44 with no duplicates |
| Deterministic | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Two slow runs matched events and every grid cell on each of 18065 steps |
| Cost | `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Across 3600 ticks the 148-square scan examined 365 or 366 cells and its 95th percentile was under 0.04 ms |
| Erase one cell | `tests/browser/paintBrush.browser.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — The crimson centre dropped from 0.9 alpha to below 0.05, with a soft edge and unchanged neighbour |
| One upload per frame | `tests/browser/levelView.browser.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — 128 expiry events called erase 128 times but advanced the texture version only once |
| Off is silent | `tests/browser/levelView.browser.test.ts`, `tests/unit/sim/paintDecay.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Sixty permanent frames called erase zero times and ten minutes of simulation emitted no expiry event |
| Worked example | `tests/unit/sim/killSplatEvent.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — The 3 by 4 blow produced a two metre crimson pool, 2.6 metre drag and an angle within 0.4 radians of atan2(4,3) |
| Streak cap | `tests/unit/sim/killSplatEvent.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — A three metre kill radius capped the streak at 3.5 metres |
| Nothing else moves | `tests/unit/sim/killSplatEvent.test.ts`, `tests/unit/level/level.test.ts`, `tests/unit/sim/determinism.test.ts`, `tests/unit/sim/combat.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Five seeded kills matched the pre-change grid hash 4260239787, event order, colours, radii and four subsequent combat draws |
| Cut to black unchanged | `tests/unit/sim/killSplatEvent.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — A critical cut to black kept a second void event with radius 0.5, zero angle and zero streak |
| Worked example, crimson kill | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — Canvas spies checked a 16 px pool, 20.8 by 8.8 px drag and five to eight single pixel dark crimson bristles at 60 to 100 percent length |
| No confetti colours | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — All crimson pixels with alpha at least 0.3 stayed within the hue bound |
| Numbers in the tuning | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — Brush tuning read two drips and three speckles |
| Same event, same pixels | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — Two independent canvases produced identical RGBA bytes for the same kill |
| Islands | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — All twelve pigment and radius pairs passed four-connected island count and dominant area checks |
| The old brush fails the test | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — The same island classifier rejected at least three cases with the original brush and original zero streak |
| Halberd streak keeps working | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — The halberd retained the original pool and smear coordinates and radii with five to eight bristles |
| Operation count | `tests/browser/paintBrush.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2d65384e — A 2.5 metre kill stayed below the 48 fill and stroke limit |
| Upload only when changed | `tests/browser/paintBrush.browser.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Sixty idle frames did not upload. A single splat and two flushes advanced the texture version by one |
| Frame budget | `tests/browser/levelView.browser.test.ts` | Collex-n8q | PASS 2026-12-22 at ddc1c811 — Forty splats rendered with the same draw call count as the empty floor at the fixed camera |
