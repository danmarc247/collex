/** The exit strip of a review lifts the dock; the status chips above it move along. Bead: Collex-cmfp. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { reviews } from '../../src/game/contracts/reviews';
import { createHud, createHudStore, initialHudState } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { showReviewBanner } from '../../src/game/overlays/reviewBanner';
import { SURVIVAL_PASSIVE_IDS } from '../../src/sim/systems/survivalPassives';

const cleanup: (() => void)[] = [];
afterEach(async () => {
  for (const undo of cleanup.splice(0)) undo();
  await page.viewport(1280, 720);
});

test.each([
  [640, 360],
  [800, 450],
  [1100, 700],
  [1280, 720],
])('status chips clear the dock during a review at %ix%i', async (w, h) => {
  await page.viewport(w, h);
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const hud = createHud(host, store, { command() {}, flow() {} } as unknown as HudIntents);
  const review = reviews[0];
  cleanup.push(
    showReviewBanner(review),
    () => hud.dispose(),
    () => host.remove(),
  );
  store.setState({
    ...initialHudState(),
    settings: { ...initialHudState().settings, reducedMotion: true },
    flow: 'playing',
    scene: 'foundry',
    passives: {
      unlocked: Object.fromEntries(SURVIVAL_PASSIVE_IDS.map((id) => [id, true])),
      cooldowns: {},
      capacitorShield: 0,
      overShield: 60,
      carapaceStacks: 0,
      evadePhaseSteps: 0,
      evadeDeflectReady: false,
      adrenalineActive: false,
    } as unknown as HudState['passives'],
  });
  const box = (selector: string) => {
    const el = host.querySelector(selector);
    if (!el) throw new Error(`no ${selector}`);
    return el.getBoundingClientRect();
  };
  await expect.poll(() => box('.status-chips').height).toBeGreaterThan(0);
  const chips = box('.status-chips');
  const dock = box('.action-dock');
  const beside = chips.right <= dock.left || chips.left >= dock.right;
  expect(beside || chips.bottom <= dock.top, `chips end at ${chips.bottom}, dock starts at ${dock.top}`).toBe(
    true,
  );
});
