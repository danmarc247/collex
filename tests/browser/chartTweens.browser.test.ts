import { expect, test, vi } from 'vitest';
import { createAvatar } from '../../src/game/hud/character/avatar';
import { waterfall } from '../../src/game/hud/character/characterMath/damageWaterfall';
import { createCompareChart } from '../../src/game/hud/character/compareChart';
import { createRadar } from '../../src/game/hud/character/radar';
import { createTicker, type Ticker } from '../../src/game/hud/character/ticker';
import { createWaterfall } from '../../src/game/hud/character/waterfall';
import { createRng } from '../../src/sim/core';
import { generateItem } from '../../src/sim/items/generate';

test('chart animation changes geometry without querying nodes or rewriting static labels', () => {
  const jobs = new Map<string, (t: number) => void>();
  const ticker: Ticker = {
    run(key, interp, apply) {
      jobs.set(key, (t) => apply(interp(t)));
    },
    setOpen() {},
    setPaused() {},
    pending: () => jobs.size > 0,
  };
  const avatar = createAvatar(ticker);
  const radar = createRadar(ticker);
  const bars = createWaterfall(ticker);
  const a = waterfall({ damage: 20 }, 20, 11, 'halberd', true);
  const b = waterfall({ damage: 55 }, 55, 11, 'halberd', true);
  const base = [1, 2, 3, 4, 5, 6] as [number, number, number, number, number, number];
  bars.update(a, null);
  bars.update(b, a);
  radar.update({ base, build: base, preview: null });
  radar.update({ base, build: [7, 8, 9, 10, 11, 12], preview: base });
  avatar.focus('weapon');
  const frame = (t: number) => {
    for (const job of jobs.values()) job(t);
  };
  frame(0);
  const parts = [
    avatar.el.querySelector('[data-bone="foreR"]'),
    radar.el.querySelector('.cs-shape-build'),
    bars.el.querySelector('.cs-wf-total rect'),
  ];
  frame(0.35);
  const mid = parts.map((node) => node?.outerHTML);
  radar.update({ base, build: base, preview: null });
  bars.update(a, b);
  avatar.focus('head');
  frame(0);
  expect(parts.map((node) => node?.outerHTML)).toEqual(mid);
  const before = parts.map((node) => node?.outerHTML);
  const observer = new MutationObserver(() => {});
  for (const node of [avatar.el, radar.el, bars.el])
    observer.observe(node, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'height', 'opacity', 'text-anchor', 'data-slot'],
    });
  const one = vi.spyOn(Element.prototype, 'querySelector');
  const many = vi.spyOn(Element.prototype, 'querySelectorAll');
  let count = 0;
  try {
    for (let i = 1; i <= 12; i++) frame(i / 12);
    count = one.mock.calls.length + many.mock.calls.length;
  } finally {
    one.mockRestore();
    many.mockRestore();
  }
  const writes = observer
    .takeRecords()
    .filter((record) => !(record.target as Element).closest('.cs-av-readouts'));
  observer.disconnect();
  expect(count).toBe(0);
  expect(writes.length).toBe(0);
  for (const [i, node] of parts.entries()) expect(node?.outerHTML).not.toEqual(before[i]);
  expect(avatar.el.querySelectorAll('.cs-av-readouts text')).toHaveLength(1);
  avatar.focus('boots');
  frame(1);
  expect(avatar.el.querySelectorAll('.cs-av-readouts text')).toHaveLength(4);
  expect(avatar.el.querySelectorAll('.cs-bone.marked')).toHaveLength(4);
});

test('reordered swap deltas keep the arrow and bar with their stat', () => {
  const chart = createCompareChart();
  const item = generateItem(createRng(7), { nextId: 1 }, { tier: 1, level: 3, kind: 'boots' });
  const stats = { armor: 10, damage: 20 };
  chart.update(
    item,
    [
      { stat: 'armor', delta: 5 },
      { stat: 'damage', delta: -2 },
    ],
    stats,
  );
  const armor = chart.el.querySelector('[data-stat="armor"]');
  const fill = armor?.querySelector<HTMLElement>('.cs-cmp-fill');
  expect(fill?.style.left).toBe('50%');
  chart.update(
    item,
    [
      { stat: 'damage', delta: 2 },
      { stat: 'armor', delta: -5 },
    ],
    stats,
  );
  expect(chart.el.querySelector('.cs-cmp-row:last-child')).toBe(armor);
  expect(armor?.querySelector('.cs-cmp-arrow')?.textContent).toBe('▼');
  expect(armor?.querySelector('.cs-cmp-fill')).toBe(fill);
  expect(fill?.style.left).toBe('25%');
  chart.update(null, [], stats);
  expect(chart.el.querySelector('.cs-cmp-row')).toBeNull();
});

test('Combo steps keep their nodes when values change and trailing steps disappear', () => {
  const ticker = createTicker(document.createElement('div'));
  try {
    const view = createWaterfall(ticker);
    const hit = waterfall({ damage: 20 }, 20, 11, 'halberd', true);
    view.update(hit, null, [10, 20, 30]);
    const steps = () => [...view.el.querySelectorAll('.cs-combo-step')];
    const before = steps();
    expect(before).toHaveLength(3);
    view.update(hit, null, [20, 40]);
    expect(steps()).toHaveLength(2);
    expect(steps()[0]).toBe(before[0]);
    expect(steps()[1]).toBe(before[1]);
    expect(before[0]?.querySelector('.cs-combo-val')?.textContent).toContain('20');
    expect(before[0]?.querySelector<HTMLElement>('.cs-combo-bar')?.style.width).toBe('50%');
    view.update(hit, null, []);
    expect(steps()).toHaveLength(0);
  } finally {
    ticker.dispose();
  }
});
