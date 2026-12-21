import { afterEach, beforeEach, expect, test } from 'vitest';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';

/* Collex-d25s: the simulation counts Compliance and Friction from 0 to 100. */

let host: HTMLElement;
let hud: Hud;
const store = createHudStore();

beforeEach(() => {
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
  return (fill.getBoundingClientRect().width / track.getBoundingClientRect().width) * 100;
}

test.each([0, 1, 50, 100])('at %i of 100 both meters are filled that far', (value) => {
  store.setState({ flow: 'playing', scene: 'tenement', compliance: value, friction: value });
  expect(filled('comp')).toBeCloseTo(value, 0);
  expect(filled('fric')).toBeCloseTo(value, 0);
});
