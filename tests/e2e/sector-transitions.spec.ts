/**
 * Every Sector change of the campaign through the real gate panel, with a save and a restart.
 * The rules behind the gates are covered over all Zones and floors by
 * tests/unit/sim/sectorTransitions.test.ts; this file proves that a player can reach them.
 *
 * A change that does not work yet runs as `test.fail` with its bead and turns red once it works.
 */
import { expect, test } from '@playwright/test';
import { ROUTE, type RouteStop } from '../unit/fixtures/campaignRoute';
import { arrive, closePanel, frame, ready, stored, use, where, withStarted } from './campaign';

/**
 * Sector changes that fail today, by the depth of the outpost they leave. The rules behind them work;
 * the gate panels that offer them are built and wait for the owner's look.
 */
const PANEL = "Collex-9wpb: waits for the owner's look";
const OPEN: Readonly<Record<number, string>> = { 1: PANEL, 2: PANEL, 3: PANEL };

for (const stop of ROUTE.slice(0, 4)) {
  const next = ROUTE[stop.depth + 1] as RouteStop;

  test(`${stop.name} to ${next.name}: closed with a reason, signed, travelled, played, restarted`, async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const bead = OPEN[stop.depth];
    test.fail(bead !== undefined, bead);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    const onward = page.getByTestId(`gate-hub-${next.hub}`);
    const transit = page.getByTestId('gate-hub-transit');

    // Two of three Zones clear: closed, and the panel says so.
    await arrive(page, stop, { cleared: 2 });
    await use(page, 'gate');
    await expect(onward).toBeDisabled();
    await expect(transit).toContainText(/Clear all three zones/i);
    await expect(page.getByTestId(`gate-zone-${stop.zones[2].id}`)).toBeEnabled();

    // All clear: the operator signs, then the gate leads to the next outpost.
    await arrive(page, stop, { cleared: 3 });
    if (stop.signsAt === 'supervisor') {
      await use(page, 'gate');
      await expect(onward).toBeDisabled();
      await expect(transit).toContainText(/still has to sign/i);
      await closePanel(page);
      for (let i = 0; i < 6; i++) {
        await use(page, 'supervisor');
        await closePanel(page);
      }
    }
    await use(page, 'gate');
    await expect(onward).toBeEnabled();
    await onward.click();
    await expect
      .poll(async () => [await frame(page), await where(page)][1], { timeout: 90_000 })
      .toEqual(['hub', next.depth]);

    // The new outpost offers its own Zones, the first one open.
    await use(page, 'gate');
    await expect(page.getByTestId(`gate-zone-${next.zones[1].id}`)).toBeDisabled();
    await expect(page.getByTestId(`gate-zone-${next.zones[2].id}`)).toBeDisabled();
    const before = await stored(page);
    await page.getByTestId(`gate-zone-${next.zones[0].id}`).click();
    await expect
      .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
      .not.toBe('hub');
    expect((await where(page))[1]).toBe(1);

    // The game saves on entering a Zone. Closing it brings the character back to this outpost with
    // everything it had, and the Zone counts as started.
    await page.reload();
    await ready(page);
    expect(await where(page)).toEqual(['hub', next.depth]);
    expect(await stored(page)).toEqual(withStarted(before, next.zones[0].id));
    expect(errors).toEqual([]);
  });
}
