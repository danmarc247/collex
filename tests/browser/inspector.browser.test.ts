/** The card of a rogue inspector in the real HUD: who, which side, what to try. Readable without sound or motion. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { InspectorHudState } from '../../src/game/contracts/inspectorHud';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { spawnEnemy } from '../../src/sim/systems/combat';
import type { SimInternal } from '../../src/sim/systems/internal';
import { INSPECTOR_TECHNIQUES, readInspector } from '../../src/sim/systems/rogueInspectors';
import { setSupportRole } from '../../src/sim/systems/supportRoles';
import { Enemy } from '../../src/sim/world/traits';
import { closeAll, duel, replay, rivalOf, run, spotNear, wake } from '../unit/sim/rogueInspectors/kit';
import { capture } from './fixtures/captureScene';

const halfWarned = (sim: SimInternal) => {
  const barrage = readInspector(sim)?.barrage;
  return !!barrage && barrage.left < barrage.warnSteps / 2;
};
const shots = import.meta.env.VITE_REVIEW_SHOTS;
let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;

const rival = (change: Partial<InspectorHudState> = {}): InspectorHudState => ({
  name: 'EDDA ROUNDEL',
  technique: 'barrage',
  challenge: 'quick',
  phase: 'near',
  card: true,
  side: 'EAST',
  missed: false,
  seconds: null,
  beaten: 0,
  challenges: 0,
  x: 12,
  z: 0,
  ...change,
});
const part = (id: string) => host.querySelector<HTMLElement>(`[data-testid=inspector-${id}]`);
const shows = (id: string) => part(id)?.checkVisibility() ?? false;
const words = (id: string) => part(id)?.textContent ?? '';
const show = (inspector: InspectorHudState | null) => store.setState({ inspector });

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  store.setState({
    flow: 'playing',
    scene: 'foundry',
    depth: 4,
    hp: 100,
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
  });
});
afterEach(() => {
  closeAll();
  hud.dispose();
  host.remove();
});

test('the warning says who, from which side and what could be tried, and asks for nothing', async () => {
  expect(shows('card')).toBe(false);
  show(rival());
  await expect.poll(() => shows('card')).toBe(true);
  expect(words('name')).toBe('INSPECTOR EDDA ROUNDEL');
  expect(words('side')).toBe('EAST');
  expect(words('challenge')).toBe('OPTIONAL // Beat them within 45 seconds');
  expect(shows('result')).toBe(false);
  expect(part('card')?.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
  expect(part('card')?.querySelector('[role=status]')?.textContent).toContain('EAST');
  const arrow = part('card')?.querySelector<HTMLElement>('.inspector-arrow');
  expect(arrow?.style.transform).toBe('rotate(90deg)');
});

test('it stands still and is large enough to read', async () => {
  show(rival({ phase: 'fight', seconds: 31 }));
  await expect.poll(() => words('result')).toBe('31 s left');
  const card = part('card');
  expect(card?.getAnimations({ subtree: true })).toEqual([]);
  for (const el of card?.querySelectorAll<HTMLElement>('p, span') ?? [])
    expect(Number.parseFloat(getComputedStyle(el).fontSize), el.className).toBeGreaterThanOrEqual(12);
  const box = card?.getBoundingClientRect();
  expect(box?.right).toBeLessThanOrEqual(1280);
  expect(box?.bottom).toBeLessThanOrEqual(720);
});

test('a missed challenge and both endings are said in words, then the card goes', async () => {
  show(rival({ phase: 'fight', missed: true }));
  await expect.poll(() => words('result')).toBe('Missed. The fight still counts.');
  show(rival({ phase: 'beaten', missed: true, beaten: 3, challenges: 1 }));
  await expect.poll(() => words('line')).toBe('CASE CLOSED // 3 SO FAR');
  expect(words('result')).toBe('Not as asked. Nobody wrote it down.');
  expect(shows('challenge')).toBe(false);
  show(rival({ phase: 'beaten', beaten: 4, challenges: 2 }));
  await expect.poll(() => words('result')).toBe('Done as asked. 2 so far.');
  show(rival({ phase: 'beaten', card: false }));
  await expect.poll(() => shows('card')).toBe(false);
  show(null);
  await expect.poll(() => shows('card')).toBe(false);
});

test.skipIf(!shots).each(INSPECTOR_TECHNIQUES)(
  'review the figure with %s beside a plain elite',
  async (technique) => {
    const zone = technique === 'barrage' ? 'white_void' : 'corroded_noir';
    const sim = replay(5, zone, { technique, floor: 1 });
    sim.god = true;
    const e = duel(sim, 5);
    const kind = e.get(Enemy)?.kind ?? 'enforcer';
    const [left, right] = [spotNear(sim, e, 2.5, 4), spotNear(sim, e, 4, 6)];
    const beside = { pack: 900, elite: true, level: 27, awake: false };
    spawnEnemy(sim, kind, left.x, left.z, beside);
    setSupportRole(sim, spawnEnemy(sim, 'standin', right.x, right.z, { ...beside, elite: false }), 'carrier');
    wake(e);
    // For the barrage: half way through its warning.
    for (let i = 0; i < 900 && (i < 40 || (technique === 'barrage' && !halfWarned(sim))); i++) run(sim, 1);
    expect(rivalOf(sim)).toBe(e);
    const at = readInspector(sim) ?? { x: 0, z: 0 };
    await capture(sim, { x: at.x, z: at.z }, `inspector-${technique}`);
  },
  90000,
);
