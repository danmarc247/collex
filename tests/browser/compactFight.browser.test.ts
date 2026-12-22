import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';

test.each([
  [640, 360, 1],
  [640, 360, 1.5],
  [1100, 620, 1],
  [1100, 620, 1.5],
  [1280, 720, 1],
  [1280, 720, 1.5],
] as const)('combat view %ix%i leaves the player clear at HUD scale %f', async (width, height, hudScale) => {
  await page.viewport(width, height);
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  const hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  try {
    store.setState((s) => ({
      flow: 'playing',
      scene: 'tenement',
      dots: [{ kind: 'enemy', x: s.me.x, z: s.me.z }],
      settings: { ...s.settings, hudScale, subtitles: true },
      barks: [
        {
          id: 1,
          speaker: 'deck-log',
          line: 'Sub-Level 00, Condenser Vault. Atmospheric discharge falls onto standing coolant that never drains.',
        },
      ],
      loot: Array.from({ length: 8 }, (_, id) => ({
        id,
        x: width / 2,
        y: height / 2,
        name: 'Sonic Cannon',
        tier: 2,
      })),
    }));
    const box = (selector: string) => {
      const node = host.querySelector(selector);
      if (!node) throw new Error(selector);
      return node.getBoundingClientRect();
    };
    const bark = box('.bark');
    expect(bark.top).toBeGreaterThan(height / 2 + 20);
    expect(bark.bottom).toBeLessThanOrEqual(box('.action-dock').top);
    const buttons = host.querySelectorAll<HTMLButtonElement>('.loot:not([hidden])');
    expect(buttons.length).toBe(8);
    for (const button of buttons) {
      button.focus();
      const bounds = button.getBoundingClientRect();
      expect(bounds.right).toBeLessThan(width / 2 - 60);
      expect(bounds.bottom).toBeLessThanOrEqual(bark.top);
      expect(bounds.top).toBeGreaterThan(30);
    }
  } finally {
    hud.dispose();
    host.remove();
  }
});
