/** The chassis trial at the console and on the HUD: started by keyboard and by gamepad, readable in words. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { TrialHudState } from '../../src/game/contracts/provingTrial';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { Command } from '../../src/sim/world/actions';

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;
let sent: Command[];
let opened: unknown[];

const trial = (change: Partial<TrialHudState> = {}): TrialHudState => ({
  id: 'vanguard_breacher',
  phase: 'off',
  finished: ['arc_technician'],
  room: 1,
  rooms: 3,
  rounds: 0,
  roundsNeeded: 2,
  beat: 'dodge',
  incoming: 0,
  held: 0,
  retries: 0,
  ...change,
});
const part = (id: string) => host.querySelector<HTMLElement>(`[data-testid=${id}]`);

beforeEach(async () => {
  await page.viewport(1280, 720);
  sent = [];
  opened = [];
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, {
    command: (cmd) => sent.push(cmd),
    flow: () => {},
    openStation: (kind) => opened.push(kind),
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  store.setState({ flow: 'playing', scene: 'hub', depth: 0, provingMode: 'single_standin', trial: trial() });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

async function openConsole(): Promise<HTMLElement> {
  store.setState({ openStation: 'dubbing' });
  await expect.poll(() => part('trial-toggle')?.checkVisibility()).toBe(true);
  return part('trial-toggle') as HTMLElement;
}

test.each(['keyboard', 'gamepad'])('the console starts and ends a trial with the %s', async (device) => {
  const toggle = await openConsole();
  expect(part('trial-list')?.querySelector('[data-trial=arc_technician]')?.textContent).toContain('PASSED');
  const press = async (button: HTMLElement) => {
    button.focus();
    if (device === 'keyboard') await userEvent.keyboard('{Enter}');
    else hud.menuAction('activate');
  };
  await press(toggle);
  expect(sent).toEqual([{ type: 'proving_trial', action: 'start' }]);
  // The panel closes, because the trial begins in the bay.
  expect(opened).toEqual([null]);
  store.setState({ trial: trial({ phase: 'waiting' }) });
  await expect.poll(() => part('trial-toggle')?.textContent).toContain('LEAVE');
  await press(part('trial-toggle') as HTMLElement);
  expect(sent.at(-1)).toEqual({ type: 'proving_trial', action: 'leave' });
  expect(opened).toHaveLength(1);
});

test('another outpost offers no trial', async () => {
  await openConsole();
  store.setState({ depth: 1, trial: null });
  await expect.poll(() => part('trial-toggle')).toBeNull();
});

test('the card says in words what sound and motion say, in text of 12 px or more', async () => {
  const card = () => part('trial-card') as HTMLElement;
  expect(card().checkVisibility()).toBe(false);
  store.setState({ trial: trial({ phase: 'live', room: 2, rounds: 1, incoming: 2, retries: 3 }) });
  await expect.poll(() => card().checkVisibility()).toBe(true);
  expect(part('trial-order')?.textContent).toBe('DODGE THROUGH THE STRIKE');
  expect(part('trial-incoming')?.textContent).toBe('INCOMING 2');
  expect(part('trial-room')?.textContent).toBe('ROOM 2 OF 3');
  expect(part('trial-retry')?.textContent).toBe('RETRY 3 // SAME ROOM');
  const box = card().getBoundingClientRect();
  expect(box.right).toBeLessThanOrEqual(1280);
  expect(box.left).toBeGreaterThan(640);
  for (const el of card().querySelectorAll<HTMLElement>('p, span'))
    expect(Number.parseFloat(getComputedStyle(el).fontSize), el.className).toBeGreaterThanOrEqual(12);
  // A mark that ends does not move the rest of the card.
  const height = box.height;
  store.setState({ trial: trial({ phase: 'live', room: 2, rounds: 1, incoming: 0, retries: 3 }) });
  await expect.poll(() => part('trial-incoming')?.textContent?.trim()).toBe('');
  expect(card().getBoundingClientRect().height).toBe(height);
  store.setState({ trial: trial({ phase: 'done' }) });
  await expect.poll(() => part('trial-order')?.textContent).toContain('TRIAL PASSED');
});
