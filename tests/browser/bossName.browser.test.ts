/** The large name of a boss at every interface size and on every Zone. Spec: boss-entrance. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { bossEntrances } from '../../src/game/game/bossEntrance/entrances';
import { createBossNameplate } from '../../src/game/game/bossEntrance/nameplate';
import '../../src/game/hud/hud.css';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';

const root = document.createElement('div');
root.style.cssText = 'position:fixed;inset:0';
document.body.append(root);
afterEach(async () => {
  root.replaceChildren();
  await page.viewport(1280, 720);
});

const brightness = (color: string) => {
  const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).map((v) => {
    const c = +v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Scenario: All bosses
test.each([
  [1920, 1080, 1],
  [1920, 1080, 2.6],
  [1280, 720, 2.6],
  [844, 390, 2.6],
  [390, 844, 2.6],
])('every name and line is whole and in the lowest part at %dx%d, size %f', async (w, h, scale) => {
  await page.viewport(w, h);
  // As in the game: the size of the interface is set on the interface itself, beside the name.
  const hud = document.createElement('div');
  hud.dataset.hud = 'full';
  hud.style.setProperty('--hud-scale', String(scale));
  root.append(hud);
  const plate = createBossNameplate(root);
  for (const boss of bossEntrances) {
    plate.write(boss, ZONE_PALETTES.corroded_noir);
    plate.show(1, 1, true);
    for (const selector of ['.boss-name-size', '.boss-name-line']) {
      const el = root.querySelector(selector) as HTMLElement;
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = range.getBoundingClientRect();
      expect(box.left, `${boss.name} ${selector}`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${boss.name} ${selector}`).toBeLessThanOrEqual(w);
      expect(box.bottom, `${boss.name} ${selector}`).toBeLessThanOrEqual(h);
      // The head of the boss is above this line.
      expect(box.top, `${boss.name} ${selector}`).toBeGreaterThanOrEqual(h * 0.62);
    }
    const line = root.querySelector('.boss-name-line') as HTMLElement;
    const size = Number.parseFloat(getComputedStyle(line).fontSize);
    expect(size).toBeCloseTo(Math.max(16, Math.min(0.03 * h * scale, 0.05 * h)), 0);
  }
  plate.dispose();
});

test('the text stands out from its ground on every Zone, dark or white', () => {
  const plate = createBossNameplate(root);
  const boss = bossEntrances[0];
  if (!boss) throw Error('no boss');
  for (const [zone, palette] of Object.entries(ZONE_PALETTES)) {
    plate.write(boss, palette);
    plate.show(1, 1, true);
    const style = getComputedStyle(root.querySelector('.boss-name') as HTMLElement);
    const text = brightness(style.color);
    const ground = brightness(style.getPropertyValue('--name-ground'));
    const contrast = (Math.max(text, ground) + 0.05) / (Math.min(text, ground) + 0.05);
    expect(contrast, zone).toBeGreaterThanOrEqual(7);
  }
  plate.dispose();
});

// Scenario: First boss of a session
test('the rehearsal paints the real name unseen and unannounced, and ends by itself', () => {
  const plate = createBossNameplate(root);
  const boss = bossEntrances[0] as (typeof bossEntrances)[number];
  const box = root.querySelector('.boss-name') as HTMLElement;
  let frames = 1;
  while (!plate.rehearse(boss, ZONE_PALETTES.corroded_noir)) {
    const { visibility, opacity } = getComputedStyle(box);
    expect(visibility).toBe('visible');
    expect(Number(opacity)).toBeGreaterThan(0);
    expect(Number(opacity) * 255).toBeLessThan(1.1);
    expect(box.ariaHidden).toBe('true');
    expect(++frames).toBeLessThan(60);
  }
  expect(getComputedStyle(box).visibility).toBe('hidden');
  plate.write(boss, ZONE_PALETTES.corroded_noir);
  expect(box.ariaHidden).toBeNull();
  plate.dispose();
});
