import { afterEach, beforeEach, expect, test } from 'vitest';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';

/* Collex-d25s: the simulation counts Compliance and Friction from 0 to 100. */

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;

beforeEach(() => {
  store = createHudStore();
  host = document.createElement('div');
  document.body.append(host);
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

/** Filled share of a meter in percent, as drawn. */
function filled(name: 'comp' | 'fric'): number {
  const fill = host.querySelector<HTMLElement>(`.dock-meter-${name}`);
  const track = fill?.parentElement;
  if (!fill || !track) throw new Error(`no ${name} meter`);
  fill.style.transition = 'none';
  return (fill.getBoundingClientRect().width / track.clientWidth) * 100;
}

test.each([0, 1, 50, 100])('at %i of 100 both meters are filled that far', (value) => {
  store.setState({ flow: 'playing', scene: 'tenement', compliance: value, friction: value });
  expect(filled('comp')).toBeCloseTo(value, 0);
  expect(filled('fric')).toBeCloseTo(value, 0);
});

test('meter values and fills use the same rounded, bounded values from the store', () => {
  store.setState({ flow: 'playing', scene: 'tenement', compliance: 23.6, friction: 71.2 });
  const read = () =>
    Array.from(host.querySelectorAll('.dock-meters [role=progressbar]'), (meter) => [
      meter.getAttribute('aria-valuenow'),
      meter.querySelector<HTMLElement>('.dock-meter-fill')?.style.width,
    ]);
  expect(read()).toEqual([
    ['24', '24%'],
    ['71', '71%'],
  ]);
  store.setState({ compliance: -1, friction: 120 });
  expect(read()).toEqual([
    ['0', '0%'],
    ['100', '100%'],
  ]);
});

// Scenario: Jitter off with reduced motion
test('reduced motion removes jitter while preserving the current decay level', () => {
  const settings = store.getState().settings;
  store.setState({
    flow: 'playing',
    scene: 'tenement',
    settings: { ...settings, reducedMotion: false },
    decay: 0.75,
  });
  const effect = host.querySelector<HTMLElement>('.decay-fx');
  expect(effect?.classList.contains('decay-jitter')).toBe(true);
  store.setState({ settings: { ...settings, reducedMotion: true } });
  expect(effect?.classList.contains('decay-jitter')).toBe(false);
  expect(effect?.classList.contains('decay-still')).toBe(true);
  expect(effect?.classList.contains('decay-on')).toBe(true);
  expect(effect?.style.getPropertyValue('--decay')).toBe('0.75');
  store.setState({ decay: 0 });
  expect(effect?.classList.contains('decay-on')).toBe(false);
});

test('pointing at a bar of the dock names it; the names follow the interface decay, the values stay', () => {
  const bars = () =>
    [...host.querySelectorAll<HTMLElement>('.action-dock [role=progressbar]')].map((bar) => [
      bar.closest<HTMLElement>('[title]')?.title,
      bar.getAttribute('aria-label'),
      bar.getAttribute('aria-valuenow'),
    ]);
  const values = { hp: 37.2, hpMax: 80, energy: 20, energyMax: 100, compliance: 37.6, friction: 8 };
  store.setState({ flow: 'playing', scene: 'tenement', decay: 0.2, ...values });
  expect(bars()).toEqual([
    ['INTEGRITY', 'INTEGRITY', '47'],
    ['STAMINA', 'STAMINA', '20'],
    ['RATING 38', 'RATING', '38'],
    ['ENTROPY 8', 'ENTROPY', '8'],
  ]);
  expect(host.querySelector('[data-testid=dock-hp]')?.textContent).toContain('38/80');
  // The compact dock shows the numbers without the names (owner, 23 December 2026).
  expect(host.querySelector('.dock-finale-label')?.checkVisibility()).toBe(false);
  store.setState({ decay: 0.65 });
  expect(bars().map(([, name]) => name)).toEqual(['COHERENCE', 'STAMINA', 'SYNC', 'ENTROPY']);
  store.setState({ decay: 0.85 });
  expect(bars()).toEqual([
    ['CHASSIS COHERENCE', 'CHASSIS COHERENCE', '47'],
    ['NEURAL LOAD', 'NEURAL LOAD', '20'],
    ['SYNC DRIFT 38', 'SYNC DRIFT', '38'],
    ['ENTROPY 8', 'ENTROPY', '8'],
  ]);
});
