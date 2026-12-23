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
  const fill = host.querySelector<HTMLElement>(`.ad-meter-${name}`);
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

test('meter numbers and fills use the same rounded, bounded values from the store', async () => {
  store.setState({ flow: 'playing', scene: 'tenement', compliance: 23.6, friction: 71.2 });
  const read = () =>
    Array.from(host.querySelectorAll('[data-testid=hud-meters] .meter'), (meter) => [
      meter.querySelector('.meter-num')?.textContent,
      meter.querySelector<HTMLElement>('.meter-fill')?.style.width,
    ]);
  expect(read()).toEqual([
    ['24', '24%'],
    ['71', '71%'],
  ]);
  store.setState({ compliance: -1, friction: 120 });
  // The fills jump, the numbers roll to the new value.
  expect(read().map(([, width]) => width)).toEqual(['0%', '100%']);
  await expect.poll(read).toEqual([
    ['0', '0%'],
    ['100', '100%'],
  ]);
});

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
  expect(effect?.style.getPropertyValue('--decay')).toBe('0.75');
  store.setState({ decay: 0 });
  expect(effect?.classList.contains('decay-on')).toBe(false);
});
