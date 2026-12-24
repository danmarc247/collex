/** openspec: hud-widgets, chip for lost armor: words, place and size. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, initialHudState } from '../../src/game/hud';
import { summarizeAilments } from '../../src/sim/systems';
import { createAilmentState } from '../../src/sim/systems/ailments';

let host: HTMLElement;
let hud: ReturnType<typeof createHud>;
let store: ReturnType<typeof createHudStore>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const chip = () => {
  const el = host.querySelector<HTMLElement>('[data-testid=armor-chip]');
  return el?.checkVisibility() ? el : null;
};
const words = () => [...(chip()?.children ?? [])].map((part) => part.textContent);
const show = (armorLossSteps: number) =>
  store.setState({ flow: 'playing', scene: 'foundry', armorLossSteps });

/** Burn, poison and shock at their longest text. */
function everyAilment() {
  const state = createAilmentState();
  for (const id of ['burn', 'poison', 'shock'] as const)
    Object.assign(state[id], { active: true, stacks: 3, remainingSteps: 299, buildup: 40 });
  return summarizeAilments(state);
}

test('the chip says in words what is lost and for how long, and goes with the time', () => {
  expect(chip()).toBe(null);
  show(144);
  expect(words()).toEqual(['▼', 'ARMOR −35%', '2.4s']);
  const parts = [chip(), ...(chip()?.children ?? [])];
  for (const part of parts) {
    if (!part) throw Error('no chip');
    const style = getComputedStyle(part);
    expect([style.animationName, style.transitionDuration]).toEqual(['none', '0s']);
  }
  show(6);
  expect(words()[2]).toBe('0.1s');
  show(0);
  expect(chip()).toBe(null);
  expect(host.querySelector<HTMLElement>('[data-testid=status-ailments]')?.checkVisibility()).toBe(false);
});

test('the character sheet keeps the armor of the build', () => {
  store.setState({ flow: 'playing', scene: 'foundry' });
  hud.toggleInventory(true);
  const armor = () => host.querySelector('[data-testid=ucs-stat-armor]')?.textContent;
  const before = armor();
  expect(before).toMatch(/\d/);
  show(180);
  expect(armor()).toBe(before);
});

test.each([
  [640, 360, 1],
  [640, 360, 1.3],
  [1280, 720, 0.85],
  [1280, 720, 1],
  [1280, 720, 1.3],
  [1440, 900, 1],
  [1440, 900, 1.3],
  [1920, 1080, 1],
  [3840, 2160, 1],
  [3840, 2160, 1.3],
])('at %i x %i and text size %f it fits beside all ailments', async (width, height, size) => {
  await page.viewport(width, height);
  store.setState({
    settings: { ...initialHudState().settings, hudScale: size, textScale: size },
    ailments: everyAilment(),
  });
  show(180);
  await document.fonts.ready;
  const boxes = [...host.querySelectorAll<HTMLElement>('.status-chip, .action-dock')].filter((el) =>
    el.checkVisibility(),
  );
  expect(boxes).toHaveLength(5);
  for (const [i, el] of boxes.entries()) {
    const a = el.getBoundingClientRect();
    expect(a.left).toBeGreaterThanOrEqual(0);
    expect(a.top).toBeGreaterThanOrEqual(0);
    expect(a.right).toBeLessThanOrEqual(width);
    expect(a.bottom).toBeLessThanOrEqual(height);
    if (el.matches('.status-chip')) expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
    for (const other of boxes.slice(i + 1)) {
      const b = other.getBoundingClientRect();
      const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      expect(apart, `${el.dataset.testid} and ${other.dataset.testid}`).toBe(true);
    }
  }
});
