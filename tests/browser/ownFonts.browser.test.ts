/** Every font comes from the game's own files, under the names the styles use. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import '../../src/game/hud/fonts.css';

const line = document.createElement('span');
beforeAll(() => {
  line.style.cssText = 'position:absolute;white-space:nowrap;font-size:64px';
  line.textContent = 'Hamburgefonts 0123';
  document.body.append(line);
});
afterAll(() => line.remove());

test.each([
  ['400 16px "Bodoni Moda"', 'A'],
  ['600 16px "Bodoni Moda"', 'A'],
  ['italic 400 16px "Bodoni Moda"', 'A'],
  ['200 16px "Inter"', 'A'],
  ['300 16px "Inter"', 'A'],
  ['400 16px "Inter"', 'Ω'],
  ['500 16px "Inter"', 'Ł'],
  ['300 16px "IBM Plex Mono"', 'A'],
  ['400 16px "IBM Plex Mono"', 'A'],
  ['500 16px "IBM Plex Mono"', 'Ł'],
  ['400 16px "Noto Sans"', 'Δ'],
  ['700 16px "Noto Sans"', 'A'],
])('%s has a face for %s and loads it', async (font, text) => {
  const faces = await document.fonts.load(font, text);
  expect(faces).toHaveLength(1);
  expect(faces[0]?.status).toBe('loaded');
});

test('no font file comes from another host', async () => {
  await document.fonts.load('400 16px "Inter"', 'A');
  const hosts = performance
    .getEntriesByType('resource')
    .filter((entry) => /\.woff2?(\?|$)/.test(entry.name))
    .map((entry) => new URL(entry.name).host);
  expect(hosts.length).toBeGreaterThan(0);
  expect(new Set(hosts)).toEqual(new Set([location.host]));
});

test('Bodoni draws large text with its optical size, not as an enlarged small cut', async () => {
  await document.fonts.load('400 64px "Bodoni Moda"', 'A');
  line.style.fontFamily = '"Bodoni Moda"';
  const width = (setting: string) => {
    line.style.fontVariationSettings = setting;
    return line.getBoundingClientRect().width;
  };
  expect(width('"opsz" 6')).not.toBeCloseTo(width('"opsz" 96'), 0);
  expect(width('normal')).not.toBeCloseTo(width('"opsz" 6'), 0);
});
