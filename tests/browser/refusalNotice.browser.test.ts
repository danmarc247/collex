import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { REFUSAL_NOTICE } from '../../src/game/finale/finaleText';
import { createRefusalNotice } from '../../src/game/finale/refusalNotice';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents } from '../../src/game/hud/state';

describe('the notice that refusing skips the last fight', () => {
  let host: HTMLElement;
  let hud: Hud;
  const store = createHudStore();
  const noop = () => {};
  const intents: HudIntents = {
    command: noop,
    flow: noop,
    openStation: noop,
    toggleInventory: noop,
    settings: noop,
    uiSound: noop,
  };

  beforeEach(() => {
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0';
    document.body.append(host);
    hud = createHud(host, store, intents);
    hud.registerWidget(createRefusalNotice());
  });
  afterEach(() => {
    hud.dispose();
    host.remove();
  });

  const notice = () => host.querySelector<HTMLElement>('[data-testid=refusal-notice]') as HTMLElement;

  test('shows the whole text and the countdown inside the picture, and goes away', () => {
    store.setState({ flow: 'playing', decay: 1, refusalNotice: null });
    expect(notice().getBoundingClientRect().height).toBe(0);
    store.setState({ refusalNotice: { text: REFUSAL_NOTICE, hint: '5 s left. Attack to keep fighting' } });
    const box = notice().getBoundingClientRect();
    expect(box.height).toBeGreaterThan(20);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(window.innerWidth);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(notice().textContent).toBe(`${REFUSAL_NOTICE}5 s left. Attack to keep fighting`);
    store.setState({ refusalNotice: null });
    expect(notice().getBoundingClientRect().height).toBe(0);
  });
});
