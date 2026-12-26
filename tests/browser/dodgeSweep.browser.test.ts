/** The dodge button shows its cooldown with the sweep of the skill buttons (Collex-4d00.9). */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  const none = () => {};
  hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  store.setState({ ...initialHudState(), flow: 'playing', scene: 'tenement' });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

test('the sweep covers the share of the cooldown that is left and ends with it', () => {
  const dodge = host.querySelector<HTMLElement>('[data-action-glyph="dodge"]');
  const sweep = dodge?.querySelector<HTMLElement>('.dock-skill-sweep');
  const skillSweep = host.querySelector<HTMLElement>('[data-testid="skill-slot-0"] .dock-skill-sweep');
  if (!dodge || !sweep || !skillSweep) throw Error('Missing sweep');
  const at = (percent: number) => {
    store.setState({ dodgeCooldownPct: percent, dodgeCooling: percent > 0 });
    return [sweep.style.getPropertyValue('--cd-deg'), dodge.dataset.onCooldown];
  };
  expect(at(100)).toEqual(['360deg', 'true']);
  expect(at(50)).toEqual(['180deg', 'true']);
  expect(getComputedStyle(sweep).backgroundImage).toContain('180deg');
  expect(getComputedStyle(sweep).position).toBe(getComputedStyle(skillSweep).position);
  expect(sweep.getBoundingClientRect().width).toBeGreaterThan(30);
  // The sweep is not the only sign: the button also dims and swaps its small icon.
  expect(dodge.classList.contains('dock-dim')).toBe(true);
  expect(at(0)).toEqual(['0deg', 'false']);
  expect(dodge.classList.contains('dock-dim')).toBe(false);
});
