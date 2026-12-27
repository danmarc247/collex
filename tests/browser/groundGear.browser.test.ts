import '../../src/game/hud/barks.css';
import '../../src/game/hud/hud.css';
import { expect, test } from 'vitest';
import { createLootButtons } from '../../src/game/hud/lootLabel';
import { createLootLabels } from '../../src/game/hudSync/loot';
import { createRng } from '../../src/sim/core';
import { generateItem, type Item, starterInventory } from '../../src/sim/items';
import type { WorldObservation } from '../../src/sim/observations';
import { DEFAULT_CHASSIS_PROFILE_ID } from '../../src/sim/systems';

function setup() {
  const rng = createRng(7),
    inventory = starterInventory(rng);
  const head = generateItem(rng, inventory, { kind: 'head', tier: 1, level: 5 });
  const relic = generateItem(rng, inventory, { kind: 'head', tier: 4, level: 12 });
  const labels = createLootLabels(
    (_r, x) => ({ ok: true, x: x * 100, y: 300 }),
    { drop: () => {} },
    {
      get: (id: number) => ({
        label: id === 60 ? 'hidden' : id === 61 ? 'compact' : 'full',
        beam: true,
        sound: 'default',
      }),
    },
  );
  function read(items: Item[], first = 1) {
    const drops = items.map((item, i) => ({ id: first + i, drop: { item }, position: { x: 4, z: 0 } }));
    labels.read(
      {
        drops,
        inventory,
        chassis: DEFAULT_CHASSIS_PROFILE_ID,
        run: { level: 12 },
      } as unknown as WorldObservation,
      {} as never,
      { x: 0, z: 0 },
      { w: 800, h: 600 },
      0,
      true,
    );
    return labels.labels;
  }
  return { read, head, relic, inventory };
}

test('A late relic in a crowded room', () => {
  const { read, head, relic, inventory } = setup();
  inventory.equipped.head = head;
  const list = read([...Array(14).fill(head), relic]);
  expect(list).toHaveLength(14);
  expect(list.map((l) => l.id)).toContain(15);
  expect(read([relic, head], 60).map((l) => l.id)).toEqual([61]);
});
test('Compare a replacement', () => {
  const { read, head, inventory } = setup();
  const picked: number[] = [];
  const buttons = createLootButtons((id) => picked.push(id));
  const node = buttons.create();
  document.body.append(node);
  try {
    const show = (item: Item, id: number) => {
      const label = read([item], id)[0];
      if (!label) throw Error('missing label');
      buttons.paint(node, label);
    };
    show(head, 1);
    expect(node.textContent).toContain('EMPTY');
    const worn = { ...head, stats: { ...head.stats, retention: 10 } };
    inventory.equipped = { ...inventory.equipped, head: worn };
    const gain = { ...head, stats: { ...head.stats, armor: 30 } };
    show(gain, 2);
    node.focus();
    const detail = node.querySelector<HTMLElement>('.loot-delta');
    expect(detail?.textContent).toMatch(/\+\d+.*ARMOR/);
    expect(detail?.textContent).toMatch(/-\d+.*HP/);
    expect(detail && getComputedStyle(detail).display).toBe('block');
    expect(inventory.equipped.head).toBe(worn);
    inventory.equipped = { ...inventory.equipped, head: gain };
    show(gain, 2);
    expect(detail?.textContent).toContain('No DPS, HP or armor change');
    show(head, 61);
    expect(node.textContent).not.toContain('ARMOR');
    node.click();
    expect(picked).toEqual([61]);
  } finally {
    node.remove();
  }
});

test('Nearby gear stays individually selectable after combat', () => {
  const { read, head } = setup();
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.dataset.overlay = 'none';
  const pile = document.createElement('div');
  pile.className = 'loot-labels';
  hud.append(pile);
  document.body.append(hud);
  try {
    const buttons = createLootButtons();
    for (const label of read(Array(12).fill(head))) {
      const node = buttons.create();
      buttons.paint(node, label);
      pile.append(node);
    }
    const first = pile.children[0] as HTMLElement;
    const second = pile.children[1] as HTMLElement;
    first.focus();
    expect(second.getBoundingClientRect().top).toBeGreaterThan(first.getBoundingClientRect().bottom);
    expect(pile.scrollWidth).toBeLessThanOrEqual(pile.clientWidth);
    expect(getComputedStyle(pile).overflowY).toBe('auto');
  } finally {
    hud.remove();
  }
});
