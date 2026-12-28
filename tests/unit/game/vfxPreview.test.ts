import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { VFX_REGISTRY } from '../../../src/engine/vfxRegistry';
import { bindLazyVfxPreview } from '../../../src/game/game/lazyVfxPreview';
import { bindVfxPreview, VFX_PLAYERS } from '../../../src/game/game/vfxPreview';
import type { ViewContext } from '../../../src/game/view/types';

/** Change debug-menu-vfx-catalog-and-triggers: a button in the VFX tab plays the effect it names. */

let page: EventTarget;
beforeEach(() => {
  page = new EventTarget();
  vi.stubGlobal('window', page);
});
afterEach(() => vi.unstubAllGlobals());

function open() {
  const ctx: Pick<ViewContext, 'effectPreview'> = {};
  const play = vi.fn();
  const climax = vi.fn();
  const handle = vi.fn();
  const burst = vi.fn();
  const hero = { x: 3, z: 4 };
  const close = bindVfxPreview(
    ctx,
    { play } as never,
    { triggerClimax: climax },
    hero,
    { handle },
    { burst },
  );
  const view = ctx.effectPreview;
  if (!view) throw new Error('no preview');
  const fx = { onEvents: vi.fn(), triggerBossTelegraph: vi.fn(), syncBossTelegraph: vi.fn() };
  const draw = (tick: number) => view.draw(fx, { tick, time: tick / 60, lookup: {} as never });
  const press = (id: string, active = true) => {
    const category = VFX_REGISTRY.find((e) => e.id === id)?.category;
    page.dispatchEvent(new CustomEvent('collex:vfx-preview', { detail: { id, category, active } }));
  };
  return { play, climax, handle, burst, hero, close, view, fx, draw, press };
}

test('every entry either plays an effect or names the place where it is seen', () => {
  for (const { id, category, seenAt } of VFX_REGISTRY) {
    const plays = category === 'orbital_glitch' || id in VFX_PLAYERS;
    expect(plays !== Boolean(seenAt), id).toBe(true);
  }
  const known = new Set(VFX_REGISTRY.map((e) => e.id));
  for (const id of Object.keys(VFX_PLAYERS)) expect(known.has(id), id).toBe(true);
});

test('every button reaches an effect of the game', () => {
  for (const { id, seenAt, mode } of VFX_REGISTRY) {
    if (seenAt) continue;
    const t = open();
    t.press(id);
    t.draw(1);
    const input = { ailments: null, hpRatio: 1, time: 0 };
    t.view.tint(input);
    const calls = [t.play, t.climax, t.handle, t.burst, t.fx.onEvents, t.fx.triggerBossTelegraph];
    const seen = calls.some((c) => c.mock.calls.length > 0) || input.hpRatio < 1;
    // The ailment glows need ailment slots; the browser test looks at them on the figure.
    if (!/^ailment_(burn|poison|shock)/.test(id)) expect(seen, `${id} (${mode})`).toBe(true);
    t.close();
  }
});

test('hit and critical bursts play where the hero stands, the critical one larger', () => {
  const t = open();
  t.press('quarks_hit_burst');
  t.press('quarks_crit_burst');
  const [normal, crit] = t.burst.mock.calls as number[][];
  expect(normal?.slice(0, 3)).toEqual([3, 1, 4]);
  expect(crit?.[4]).toBeGreaterThan(normal?.[4] ?? 0);
  t.close();
});

test('boss warnings grow, take turns, stay in place and vanish when switched off', () => {
  const t = open();
  t.press('boss_slam_ring');
  t.press('boss_cone_sweep');
  t.hero.x = 20;
  for (let tick = 0; tick < 180; tick++) t.draw(tick);
  const shown = t.fx.triggerBossTelegraph.mock.calls as [string, { originX: number; progress: number }][];
  expect(new Set(shown.map(([pattern]) => pattern))).toEqual(new Set(['halo_charge', 'cleave_sweep']));
  expect(shown.every(([, at]) => at.originX === 3)).toBe(true);
  expect(shown[60]?.[1].progress).toBeGreaterThan(shown[10]?.[1].progress ?? 1);
  t.press('boss_slam_ring', false);
  t.press('boss_cone_sweep', false);
  t.draw(181);
  t.draw(182);
  expect(t.fx.syncBossTelegraph).toHaveBeenCalledTimes(1);
  expect(t.fx.syncBossTelegraph).toHaveBeenCalledWith(null);
  t.close();
});

test('glows last until switched off; a dodge leaves ghosts for less than half a second', () => {
  const t = open();
  t.press('ailment_low_hp_glow');
  const low = { ailments: null, hpRatio: 0.9, time: 0 };
  t.view.tint(low);
  expect(low.hpRatio).toBeLessThan(0.18);
  t.press('ailment_low_hp_glow', false);
  const well = { ailments: null, hpRatio: 0.9, time: 0 };
  t.view.tint(well);
  expect(well.hpRatio).toBe(0.9);

  expect(t.view.dodgeStep(100)).toBeNull();
  t.press('dodge_afterimage_burst');
  expect(t.view.dodgeStep(100)).toBe(0);
  expect(t.view.dodgeStep(110)).toBe(10);
  expect(t.view.dodgeStep(130)).toBeNull();
  t.close();
  t.press('dodge_afterimage_burst');
  expect(t.view.dodgeStep(131)).toBeNull();
});

test('bindLazyVfxPreview disposed while dynamic import is in flight registers no orphan listener and dispatches nothing', async () => {
  const ctx: Pick<ViewContext, 'effectPreview'> = {};
  const play = vi.fn();
  const climax = vi.fn();
  const handle = vi.fn();
  const burst = vi.fn();
  const dispose = bindLazyVfxPreview(
    ctx as ViewContext,
    { play } as never,
    { triggerClimax: climax },
    { x: 1, z: 2 },
    { handle },
    { burst },
  );

  // Trigger lazy load and immediately dispose before dynamic import('./vfxPreview') settles.
  page.dispatchEvent(
    new CustomEvent('collex:vfx-preview', { detail: { id: 'quarks_hit_burst', active: true } }),
  );
  dispose();

  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(ctx.effectPreview).toBeUndefined();
  expect(burst).not.toHaveBeenCalled();

  // Subsequent events must not hit any orphaned inner listener.
  page.dispatchEvent(
    new CustomEvent('collex:vfx-preview', { detail: { id: 'quarks_hit_burst', active: true } }),
  );
  expect(burst).not.toHaveBeenCalled();
});
