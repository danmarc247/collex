import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { initialHudState } from '../../src/game/hud/initialState';
import type { HudState } from '../../src/game/hud/state';
import { TEAR_GAP } from '../../src/game/hud/streakTear';

type Settings = HudState['settings'];
let host: HTMLElement;
let store: ReturnType<typeof createHudStore>;
let hud: ReturnType<typeof createHud>;

beforeEach(() => {
  document.body.style.background = '#000';
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  const idle = () => {};
  hud = createHud(host, store, {
    flow: idle,
    command: idle,
    openStation: idle,
    toggleInventory: idle,
    settings: idle,
    uiSound: idle,
  });
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  document.body.style.background = '';
  await page.viewport(1280, 720);
});

const one = (sel: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(sel);
  if (!el) throw Error(`missing ${sel}`);
  return el;
};
const frame = () => new Promise(requestAnimationFrame);
/** The HUD takes a new window size over in the next frame. */
async function resize(w: number, h: number) {
  await page.viewport(w, h);
  await frame();
  await frame();
}
const kindOf = (n: number) => (n >= 15 ? 'blackout' : n >= 10 ? 'rupture' : n >= 6 ? 'surge' : 'chain');
function show(count: number, remaining = 1, over: Partial<Settings> = {}, more: Partial<HudState> = {}) {
  store.setState({
    flow: 'playing',
    scene: 'tenement',
    settings: { ...initialHudState().settings, combatText: true, ...over },
    actionStamp: { kind: kindOf(count), count, remaining },
    ...more,
  });
}
const STILL = { reducedMotion: true } as const;
const moving = () => one('.action-combat').getAnimations({ subtree: true });

/** The light painted in a part of the window, counted in white pixels, and the box of what is lighter than a quarter. */
async function ink(x: number, y: number, w: number, h: number) {
  const png = Uint8Array.from(atob(await page.screenshot({ save: false })), (c) => c.charCodeAt(0));
  const image = await createImageBitmap(new Blob([png], { type: 'image/png' }));
  // The runner may show the page smaller than it is laid out.
  const k = image.width / innerWidth;
  const canvas = new OffscreenCanvas(Math.round(w * k), Math.round(h * k));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('no canvas');
  ctx.drawImage(image, -x * k, -y * k);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const box = { count: 0, left: 1e9, right: -1, top: 1e9, bottom: -1 };
  for (let i = 0; i < data.length; i += 4) {
    box.count += (data[i] ?? 0) / 255;
    if ((data[i] ?? 0) < 64) continue;
    const px = (i / 4) % canvas.width;
    const py = Math.floor(i / 4 / canvas.width);
    box.left = Math.min(box.left, px);
    box.right = Math.max(box.right, px);
    box.top = Math.min(box.top, py);
    box.bottom = Math.max(box.bottom, py);
  }
  return box;
}

const SIZES = [
  [1280, 720, 1],
  [1280, 720, 1.3],
  [1920, 1080, 1],
  [1920, 1080, 1.3],
  [3840, 2160, 1.3],
  [900, 700, 1.3],
  [900, 700, 0.85],
] as const;
const COUNTS = [2, 10, 47, 99, 124, 777, 4444, 9999];

// Scenario: Never cut off
describe.each(SIZES)('at %i x %i with text size %f', (w, h, textScale) => {
  const size = { ...STILL, hudScale: textScale, textScale };

  test('every digit is painted whole, like the same number without any box around it', async () => {
    await resize(w, h);
    show(4444, 1, size);
    await document.fonts.load('600 90px "Bodoni Moda"', '0123456789');
    await document.fonts.ready;
    for (const count of [47, 124, 4444]) {
      show(count, 1, size);
      one('.ac-rows').style.visibility = one('.ac-words').style.visibility = 'hidden';
      const digits = one('.ac-digits');
      const drawn = digits.getBoundingClientRect();
      const free = document.createElement('div');
      const like = getComputedStyle(digits);
      free.textContent = String(count);
      free.style.cssText = `position:fixed;left:100px;top:0;padding:60px;z-index:99;color:${like.color};
        font-family:${like.fontFamily};font-size:${like.fontSize};font-weight:${like.fontWeight};line-height:1;
        font-variant-numeric:${like.fontVariantNumeric};font-variation-settings:${like.fontVariationSettings};
        font-kerning:none;background:#000`;
      const pad = 24;
      const mine = await ink(drawn.x - pad, drawn.y, drawn.width + 2 * pad, drawn.height);
      document.body.append(free);
      const plain = await ink(160 - pad, 60, drawn.width + 2 * pad, drawn.height);
      free.remove();
      expect(mine.count, `${count}`).toBeGreaterThan(200);
      expect(Math.abs(mine.count / plain.count - 1), `ink of ${count}`).toBeLessThan(0.03);
      expect(Math.abs(mine.right - mine.left - (plain.right - plain.left)), `width of ${count}`).toBeLessThan(
        3,
      );
      expect(
        Math.abs(mine.bottom - mine.top - (plain.bottom - plain.top)),
        `height of ${count}`,
      ).toBeLessThan(3);
    }
  });

  test('from 2 to 9999 the drawing stays in the window and in its black field, off the middle', async () => {
    await resize(w, h);
    for (const count of COUNTS) {
      show(count, 1, size);
      const field = one('.ac-field').getBoundingClientRect();
      const plate = one('.ac-plate').getBoundingClientRect();
      expect(plate.left).toBeGreaterThanOrEqual(0);
      expect(plate.right, `${count}`).toBeLessThan(w * 0.5);
      expect(plate.bottom).toBeLessThan(h * 0.6);
      for (const part of ['.ac-digits', '.ac-rows', '.ac-title', '.ac-caption']) {
        const r = one(part).getBoundingClientRect();
        // The line of a digit is higher than its ink: an eighth is empty above.
        const spare = part === '.ac-digits' ? r.height * 0.13 : 0;
        expect(r.left, part).toBeGreaterThanOrEqual(field.left);
        expect(r.right, part).toBeLessThanOrEqual(field.right);
        expect(r.top + spare, `${part} ${count}`).toBeGreaterThanOrEqual(field.top);
        expect(r.bottom, part).toBeLessThanOrEqual(field.bottom);
      }
      expect(one('.ac-digits').getBoundingClientRect().bottom).toBeLessThan(
        one('.ac-title').getBoundingClientRect().bottom,
      );
    }
  });
});

// Scenario: Beside every panel
test.each(SIZES)('beside every panel of the fight at %i x %i with text size %f', async (w, h, textScale) => {
  await resize(w, h);
  const more = {
    place: 'CORRODED NOIR',
    currencies: { scrip: 999999, tape: 888888, redactions: 777777 },
    boss: {
      id: 'understudy',
      name: 'THE OCHRE SOVEREIGN',
      level: 7,
      active: true,
      defeated: false,
      hp: 1430,
      maxHp: 2400,
      phase: 2,
      status: 'active',
      staggerGauge: 62,
      staggered: false,
      enraged: false,
    },
    comboHint: { poisonSlot: 0, burnSlot: 1 },
    levelUp: { level: 12, id: 1, hp: 12, damagePct: 4.4 } satisfies HudState['levelUp'],
    barks: [{ id: 1, speaker: 'DECK-LOG', line: 'A steel chair turns a quarter rotation every minute.' }],
    loot: Array.from({ length: 6 }, (_, id) => ({ id, x: w / 2, y: h / 2, name: 'Padded Gloves', tier: 2 })),
  } as unknown as Partial<HudState>;
  for (const count of [124, 9999]) {
    show(count, 1, { ...STILL, hudScale: textScale, textScale }, more);
    for (const loot of host.querySelectorAll('.loot')) loot.setAttribute('aria-description', 'New gloves');
    const a = one('.ac-plate').getBoundingClientRect();
    const others = [
      ...host.querySelectorAll('.zone:not(.zone-overlay) > *, .loot-labels, .minimap-radar-wrap'),
    ].filter((el) => el.checkVisibility() && el.getBoundingClientRect().height > 0);
    expect(others.some((el) => el.matches('.boss-hud'))).toBe(true);
    expect(others.length).toBeGreaterThan(5);
    for (const el of others) {
      const b = el.getBoundingClientRect();
      const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      expect(apart, `${count} and ${el.className} ${JSON.stringify([a, b])}`).toBe(true);
    }
  }
  // Menus and conversations take its place.
  one('.hud').dataset.overlay = 'inventory';
  expect(one('.ac-plate').getBoundingClientRect().width).toBe(0);
});

// Scenario: Never cut off
test('the largest jump of a tear stays in the window', async () => {
  await resize(900, 700);
  show(9998, 1, { hudScale: 1.3, textScale: 1.3 });
  show(9999, 1, { hudScale: 1.3, textScale: 1.3 });
  const all = moving();
  expect(all.length).toBe(10);
  for (const at of [0, 60, 120, 200]) {
    for (const a of all) {
      a.pause();
      a.currentTime = at;
    }
    for (const digits of host.querySelectorAll('.ac-band .ac-digits')) {
      const r = digits.getBoundingClientRect();
      expect(r.left).toBeGreaterThanOrEqual(24);
      expect(r.right).toBeLessThan(450);
    }
  }
});

test('the digits use the loaded Bodoni Moda face at every growth step', async () => {
  for (const count of [2, 10, 25, 50, 100]) {
    show(count, 1, STILL);
    const style = getComputedStyle(one('.ac-strip'));
    expect(style.fontFamily.split(',')[0]).toBe('"Bodoni Moda"');
    expect(style.fontVariantNumeric).toContain('tabular-nums');
    const faces = await document.fonts.load(
      `${style.fontWeight} ${style.fontSize} "Bodoni Moda"`,
      '0123456789',
    );
    expect(faces.length).toBeGreaterThan(0);
  }
});

// Scenario: Steps of growth
test('10, 25, 50 and 100 are steps: larger, heavier, more rows, from one baseline', () => {
  const seen = [2, 10, 25, 50, 100].map((count) => {
    show(count, 1, STILL);
    const style = getComputedStyle(one('.ac-count'));
    return {
      size: Number.parseFloat(style.fontSize),
      weight: Number(style.fontWeight),
      light: (one('.ac-rows').querySelector('path')?.getAttribute('d') ?? '').split('M').length,
      base: Math.round(
        one('.ac-digits').getBoundingClientRect().bottom - one('.ac-count').offsetHeight * 0.14,
      ),
      words: one('.ac-title').getBoundingClientRect().top,
    };
  });
  for (const [i, now] of seen.entries()) {
    const before = seen[i - 1];
    if (!before) continue;
    expect(now.size).toBeGreaterThan(before.size * 1.12);
    expect(now.weight).toBeGreaterThan(before.weight);
    expect(now.light).toBeGreaterThan(before.light);
    expect(now.words).toBe(before.words);
  }
  // Inside a step nothing changes but the digits.
  show(25, 1, STILL);
  const width = one('.ac-plate').offsetWidth;
  show(48, 1, STILL);
  expect(one('.ac-plate').offsetWidth).toBe(width);
});

// Scenario: The drawing is the clock
test('the rows of light slide back into the number with the time', () => {
  const end = () =>
    one('.ac-rows svg').getBoundingClientRect().right - one('.ac-rows').getBoundingClientRect().left;
  show(30, 1, STILL);
  const whole = end();
  show(30, 0.5, STILL);
  expect(end() / whole).toBeCloseTo(0.5, 1);
  show(30, 0, STILL);
  expect(end()).toBeCloseTo(0, 0);
});

// Scenario: Torn only while it changes
test('a change tears for less than 0.3 s, and twenty kills a second start under three bursts a second', () => {
  const now = vi.spyOn(performance, 'now');
  try {
    now.mockReturnValue(10_000);
    show(30);
    const first = moving();
    expect(first.length).toBeGreaterThan(0);
    for (const a of first) expect(Number(a.effect?.getComputedTiming().endTime)).toBeLessThan(300);
    let bursts = 0;
    let last = first[0];
    for (let i = 1; i <= 60; i++) {
      now.mockReturnValue(10_000 + i * 50);
      show(30 + (i % 15));
      const a = moving()[0];
      if (a && a !== last) bursts++;
      last = a ?? last;
    }
    expect(TEAR_GAP).toBeGreaterThan(334);
    expect(bursts).toBeGreaterThan(3);
    expect(bursts).toBeLessThanOrEqual(8);
    for (const a of moving()) a.finish();
    for (const band of host.querySelectorAll('.ac-band')) expect(getComputedStyle(band).opacity).toBe('0');
  } finally {
    now.mockRestore();
  }
});

// Scenario: Calm settings
test.each([{ reducedMotion: true }, { reduceFlashing: true }])('with %o only the number changes', (calm) => {
  show(99, 1, calm);
  show(100, 0.9, calm);
  expect(moving()).toEqual([]);
  // Turning it on in the middle of a burst ends the burst.
  show(101);
  expect(moving().length).toBeGreaterThan(0);
  show(101, 0.9, calm);
  expect(moving()).toEqual([]);
});

// Scenario: Combat text off
test('without combat text the bare number of kills stays, broken objects do not count up', () => {
  show(12, 1, { combatText: false });
  expect(one('.action-combat').hidden).toBe(false);
  expect(one('.ac-words').getBoundingClientRect().width).toBe(0);
  expect(moving()).toEqual([]);
  store.setState({ actionStamp: { kind: 'wreckage', count: 4, remaining: 1 } });
  expect(one('.action-combat').hidden).toBe(true);
});

// Scenario: Cheap hits
test('a kill reads no style, adds no element and moves no neighbour', async () => {
  show(110, 1);
  await frame();
  const styles = vi.spyOn(window, 'getComputedStyle');
  const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect');
  const seen = new MutationObserver(() => {});
  seen.observe(one('.action-combat'), { subtree: true, childList: true, characterData: true });
  const shifts: PerformanceEntry[] = [];
  const watch = new PerformanceObserver((l) => shifts.push(...l.getEntries()));
  watch.observe({ type: 'layout-shift' });
  try {
    for (let i = 111; i < 160; i++) {
      store.setState({ actionStamp: { kind: 'blackout', count: i, remaining: 1 } });
      expect(styles.mock.calls.some(([el]) => one('.action-combat').contains(el))).toBe(false);
    }
    expect(seen.takeRecords()).toEqual([]);
    expect(rects.mock.instances.some((el) => one('.action-combat').contains(el as unknown as Node))).toBe(
      false,
    );
    await frame();
    await frame();
    expect(shifts).toEqual([]);
  } finally {
    seen.disconnect();
    watch.disconnect();
    styles.mockRestore();
    rects.mockRestore();
  }
});
