import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { createPassiveSkillsState } from '../../src/sim/systems/survivalPassives';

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
  const pickups: number[] = [];
  const hud = createHud(host, store, {
    pickupDrop: (id) => pickups.push(id),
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
      passives: {
        ...createPassiveSkillsState({ kinetic_siphon: true, reinforced_bulkhead: true }),
        overShield: 48,
        capacitorShield: 32,
      },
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
    for (const id of ['kinetic_siphon', 'reinforced_bulkhead']) {
      const chip = box(`.status-chip-${id}`);
      expect(chip.width).toBeGreaterThan(0);
      expect(chip.right <= bark.left || chip.bottom <= bark.top || chip.top >= bark.bottom, id).toBe(true);
    }
    const buttons = host.querySelectorAll<HTMLButtonElement>('.loot:not([hidden])');
    expect(buttons.length).toBe(8);
    for (const button of buttons) {
      button.focus();
      const bounds = button.getBoundingClientRect();
      expect(bounds.right).toBeLessThan(width / 2 - 60);
      expect(bounds.bottom).toBeLessThanOrEqual(bark.top);
      expect(bounds.top).toBeGreaterThan(30);
    }
    store.setState((s) => ({
      actionStamp: { kind: 'blackout', count: 115, remaining: 0.7 },
      settings: { ...s.settings, combatText: true, reducedMotion: true },
    }));
    const plate = box('.ac-plate');
    expect(plate.width).toBeGreaterThan(0);
    for (const button of buttons) {
      button.focus();
      const bounds = button.getBoundingClientRect();
      expect(bounds.top).toBeGreaterThanOrEqual(plate.bottom);
      expect(bounds.bottom).toBeLessThanOrEqual(bark.top);
    }
    const last = store.getState().loot.slice(-1);
    store.setState({ loot: store.getState().loot.slice(-2) });
    store.setState({ loot: last });
    const remaining = host.querySelector<HTMLButtonElement>('.loot:not([hidden])');
    if (!remaining) throw new Error('lost final drop');
    expect(remaining.getBoundingClientRect().left).toBeCloseTo(width / 2, 0);
    remaining.click();
    expect(pickups).toEqual([7]);
    store.setState((s) => ({ nearbyScrip: 17, settings: { ...s.settings, autoPickupScrip: false } }));
    const prompt = box('.prompt');
    const line = box('.bark');
    expect(prompt.bottom <= line.top || prompt.top >= line.bottom).toBe(true);
    expect(prompt.left > width / 2 + 40 || prompt.top > height / 2 + 20).toBe(true);
    store.setState({ dots: [] });
    expect(remaining.getBoundingClientRect().left).toBeCloseTo(width / 2, 0);
  } finally {
    hud.dispose();
    host.remove();
  }
});
