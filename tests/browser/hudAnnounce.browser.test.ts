/** What a screen reader hears from the HUD, and the size of the compass letters (accessibility-hud). */
import { afterEach, expect, test, vi } from 'vitest';
import { initialHudState } from '../../src/game/hud';
import { createConversation } from '../../src/game/hud/conversation';
import { createSectorClearanceHud } from '../../src/game/hud/sectorClearanceHud';
import type { HudIntents } from '../../src/game/hud/state';
import { createStatusChips } from '../../src/game/hud/statusChips';
import { createUi } from '../../src/game/hud/ui';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** The text of every live region, without what is hidden from assistive technology. */
function heard(): string[] {
  return Array.from(document.querySelectorAll('[aria-live], [role="alert"]')).map((region) => {
    const copy = region.cloneNode(true) as Element;
    for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
    return copy.textContent ?? '';
  });
}

test('an ailment is announced once when it appears, never its timer', () => {
  const chips = createStatusChips();
  document.body.append(chips.el);
  const burn = (remainingSteps: number) =>
    chips.update({ burn: { active: true, stacks: 1, remainingSteps, buildup: 0 } } as never, null);
  burn(180);
  const first = heard();
  expect(first.join('')).toContain('BURN');
  burn(60);
  expect(heard()).toEqual(first);
  const timer = chips.el.querySelector('[data-testid="ailment-chip-burn-timer"]');
  expect(timer?.textContent).not.toBe('');
  expect(timer?.getAttribute('aria-hidden')).toBe('true');
});

test('the boss alert is announced without its countdown', () => {
  const hud = createSectorClearanceHud(document.body);
  const show = (bossSummonTelegraph: number) =>
    hud.update({
      bossState: 'telegraphing',
      hudMode: 'clearance',
      clearancePct: 80,
      remainingHostiles: 3,
      stragglerPingsActive: false,
      stragglerPings: [],
      bossSummonTelegraph,
      exitGateUnlocked: false,
    } as never);
  show(120);
  const first = heard();
  expect(first.join('')).not.toBe('');
  show(30);
  expect(heard()).toEqual(first);
});

test('each dialogue page is announced once, whole, while the typing runs', async () => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  const intents = { uiSound: vi.fn() } as unknown as HudIntents;
  const talk = createConversation(createUi(intents), intents);
  let observer: MutationObserver | null = null;
  try {
    document.body.append(talk.el);
    const line = 'The lamps in the east wing are out again.';
    const state = {
      ...initialHudState(),
      flow: 'playing' as const,
      scene: 'hub' as const,
      conversation: { lines: [{ speaker: 'gaffer', line }], choices: [] },
    };
    talk.update(state);
    const region = () => talk.el.querySelector('[data-testid="story-announce"]');
    await vi.advanceTimersByTimeAsync(100);
    expect(region()?.textContent).toBe(`MARGUERITE OKONKWO-BELL: ${line}`);
    expect(region()?.getAttribute('aria-live')).toBe('polite');
    let changes = 0;
    observer = new MutationObserver((records) => (changes += records.length));
    observer.observe(region() as Node, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    talk.update(state);
    await vi.advanceTimersByTimeAsync(1000);
    expect(observer.takeRecords()).toHaveLength(0);
    expect(changes).toBe(0);
  } finally {
    observer?.disconnect();
    talk.dispose?.();
    vi.useRealTimers();
  }
});
