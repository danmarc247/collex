/** The operator on the line: asked at the gate by keyboard and gamepad, readable without sound or colour. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { PartnerCallView, PartnerDesk } from '../../src/game/contracts/partner';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { PARTNER_VOICE } from '../../src/game/hud/partnerCall';
import type { Command } from '../../src/sim/world/actions';

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;
let sent: Command[];
const uiSound = vi.fn();

const desk = (change: Partial<PartnerDesk> = {}): PartnerDesk => ({
  rows: [
    { id: 'kroll', runs: 0, rank: 0 },
    { id: 'solis', runs: 2, rank: 2 },
    { id: 'pell', runs: 9, rank: 4 },
  ],
  highestRank: 4,
  chosen: null,
  boundTo: null,
  ...change,
});
const flank = (change: Partial<PartnerCallView> = {}): PartnerCallView => ({
  id: 1,
  operator: 'kroll',
  kind: 'flank',
  side: 3,
  count: 4,
  cast: null,
  ...change,
});
const part = (id: string) => host.querySelector<HTMLElement>(`[data-testid=${id}]`);
const shows = (id: string) => part(id)?.checkVisibility() ?? false;
const heard = () => uiSound.mock.calls.filter(([name]) => name === 'partner').length;
const say = (call: PartnerCallView | null) => store.setState({ partner: call && { desk: null, call } });

beforeEach(async () => {
  await page.viewport(1280, 720);
  sent = [];
  uiSound.mockClear();
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, {
    command: (cmd) => sent.push(cmd),
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound,
  });
});
afterEach(() => {
  vi.useRealTimers();
  hud.dispose();
  host.remove();
});

const inReplay = () => store.setState({ flow: 'playing', scene: 'foundry', depth: 4, hp: 100 });

// Scenario: Choosing an operator at the gate
test.each(['keyboard', 'gamepad'])(
  'the gate asks an operator and sends them home with the %s',
  async (device) => {
    store.setState({ flow: 'playing', scene: 'hub', depth: 0, partner: { desk: desk(), call: null } });
    store.setState({ openStation: 'gate' });
    await expect.poll(() => shows('partner-list')).toBe(true);
    expect(part('partner-list')?.textContent).toContain('Replays together: 2. Calls earlier: step 2 of 4.');
    const press = async (id: string) => {
      part(id)?.focus();
      if (device === 'keyboard') await userEvent.keyboard('{Enter}');
      else hud.menuAction('activate');
    };
    await press('partner-solis');
    expect(sent).toEqual([{ type: 'choose_partner', operator: 'solis' }]);
    store.setState({ partner: { desk: desk({ chosen: 'solis', boundTo: 'SPLINTERED WEB' }), call: null } });
    await expect.poll(() => part('partner-solis')?.textContent).toContain('SEND HOME');
    expect(host.querySelectorAll('[data-partner-status]')).toHaveLength(1);
    expect(host.querySelector('[data-partner-status]')?.textContent).toContain('SPLINTERED WEB');
    await press('partner-solis');
    expect(sent.at(-1)).toEqual({ type: 'choose_partner', operator: null });
  },
);

test('no offer before 15 clears', async () => {
  store.setState({ flow: 'playing', scene: 'hub', depth: 0, partner: null, openStation: 'gate' });
  await expect.poll(() => shows('station-panel')).toBe(true);
  expect(part('partner-list')).toBeNull();
});

// Scenario: Reading a call without sound
test('the chip gives number and side in words, the line names the speaker, and both go with the call', async () => {
  inReplay();
  expect(shows('partner-chip')).toBe(false);
  say(flank());
  await expect.poll(() => part('partner-chip')?.textContent).toBe('↙4 FROM LOWER LEFT');
  expect(part('partner-line')?.textContent).toMatch(/^VESPER KROLL/);
  expect(heard()).toBe(1);
  for (const id of ['partner-chip', 'partner-line']) {
    const size = Number.parseFloat(getComputedStyle(part(id) as HTMLElement).fontSize);
    expect(size, id).toBeGreaterThanOrEqual(12);
  }
  say(null);
  await expect.poll(() => shows('partner-chip')).toBe(false);
  await expect.poll(() => shows('partner-line'), { timeout: PARTNER_VOICE.lifeMs + 1000 }).toBe(false);
});

test('with subtitles off the chip stays and no line appears', async () => {
  inReplay();
  store.setState({ settings: { ...store.getState().settings, subtitles: false } });
  say(flank({ kind: 'cast', operator: 'solis', cast: 'beam', count: 0 }));
  await expect.poll(() => part('partner-chip')?.textContent).toBe('!LONG BEAM');
  expect(shows('partner-line')).toBe(false);
});

// Scenario: A story line is on the screen
test('while a story line shows there is neither line nor sound, and a story line cuts the operator off', async () => {
  inReplay();
  store.setState({ barks: [{ id: 5, speaker: 'pale_sovereign', line: 'You are late.' }] as never });
  await expect.poll(() => host.querySelector('.bark')).not.toBeNull();
  say(flank({ id: 2 }));
  await expect.poll(() => shows('partner-chip')).toBe(true);
  expect(shows('partner-line')).toBe(false);
  expect(heard()).toBe(0);
});

test('a story line takes the place of the operator at once', async () => {
  inReplay();
  say(flank({ id: 3 }));
  await expect.poll(() => shows('partner-line')).toBe(true);
  store.setState({ barks: [{ id: 6, speaker: 'pale_sovereign', line: 'You are late.' }] as never });
  await expect.poll(() => shows('partner-line')).toBe(false);
  expect(shows('partner-chip')).toBe(true);
});

test('calls in quick succession are heard once', async () => {
  inReplay();
  for (let id = 10; id < 15; id++) {
    say(flank({ id }));
    await expect.poll(() => shows('partner-chip')).toBe(true);
    say(null);
    await expect.poll(() => shows('partner-chip')).toBe(false);
  }
  expect(heard()).toBe(1);
});

test('the chip keeps clear of the action dock and the screen edge in a small window', async () => {
  await page.viewport(700, 400);
  inReplay();
  say(flank({ side: 1 }));
  await expect.poll(() => shows('partner-chip')).toBe(true);
  const box = (part('partner-call') as HTMLElement).getBoundingClientRect();
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(700);
  // The hero stands in the middle of the window.
  expect(box.bottom).toBeLessThan(200);
});
