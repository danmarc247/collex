/** Change overlay-word-reveal: texts over the game appear word by word, with one soft tone per word. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import '../../src/game/hud/hud.css';
import { initialHudState } from '../../src/game/hud';
import { createBarks } from '../../src/game/hud/barks';
import { createDialogueTyping } from '../../src/game/hud/dialogueTyping';
import type { HudState } from '../../src/game/hud/state';
import { createWordReveal, WORD_REVEAL, type WordReveal } from '../../src/game/hud/wordReveal';
import { createZonePreloadOverlay } from '../../src/game/hud/zonePreloadOverlay';

const LINE = 'Cycle forty-one. Recovered black-box audio from the drainage conduit.';
const WORDS = LINE.split(' ').length;
let hud: HTMLElement;
let layer: HTMLElement;
let reveal: WordReveal;
const tone = vi.fn();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const seen = (el: Element) =>
  [...el.querySelectorAll('.said-word')].filter((w) => Number(getComputedStyle(w).opacity) > 0.5).length;

beforeEach(() => {
  tone.mockClear();
  hud = document.createElement('div');
  hud.className = 'hud';
  layer = document.createElement('div');
  layer.className = 'layer-play';
  hud.append(layer);
  document.body.append(hud);
  reveal = createWordReveal(tone);
});
afterEach(() => {
  reveal.dispose();
  hud.remove();
});
function text(line = LINE): HTMLElement {
  const el = document.createElement('p');
  el.textContent = line;
  layer.append(el);
  return el;
}

test('words appear one after another with one tone each, and the text itself never changes', async () => {
  const el = text();
  const height = el.getBoundingClientRect().height;
  reveal.say(el);
  expect(el.textContent).toBe(LINE);
  expect(el.getBoundingClientRect().height).toBe(height);
  expect(seen(el)).toBeLessThan(WORDS);
  await expect.poll(() => seen(el), { timeout: 3000 }).toBe(WORDS);
  await expect.poll(() => tone.mock.calls.length, { timeout: 1000 }).toBeGreaterThan(WORDS / 2);
  expect(tone.mock.calls.length).toBeLessThanOrEqual(WORDS);
});

test('a line is complete sooner than the same line in a conversation', () => {
  const row = document.createElement('div');
  row.innerHTML = `<p class="story-line">${LINE}</p>`;
  layer.append(row);
  // Own clock: on a busy machine the real pictures come too rarely to time anything with them.
  let draw: FrameRequestCallback | undefined;
  const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => {
    draw = next;
    return 1;
  });
  let spoken = 0;
  try {
    createDialogueTyping(row, () => {}).play(false);
    expect(row.querySelector('.story-unread')).not.toBeNull();
    for (; row.querySelector('.story-unread') && spoken < 5000; spoken += 10) draw?.(spoken);
  } finally {
    frames.mockRestore();
  }
  expect(row.querySelector('.story-unread')).toBeNull();
  expect(row.textContent).toBe(LINE);
  expect(WORDS * WORD_REVEAL.wordMs).toBeLessThan(spoken * 0.7);
});

test('a long text speeds up, and a second text waits for the first', () => {
  const long = text(Array.from({ length: 60 }, (_, i) => `word${i}`).join(' '));
  reveal.say(long);
  const at = (el: Element, i: number) =>
    Number.parseFloat(
      (el.querySelectorAll<HTMLElement>('.said-word')[i] as HTMLElement).style.getPropertyValue('--said-at'),
    );
  expect(at(long, 59)).toBeLessThan(WORD_REVEAL.textMs);
  const second = text('Two words');
  reveal.say(second);
  expect(at(second, 0)).toBeGreaterThan(at(long, 59));
  expect(at(second, 0)).toBeLessThanOrEqual(WORD_REVEAL.waitMs);
});

test('a covered text waits in silence and starts when it can be seen', async () => {
  layer.style.visibility = 'hidden';
  const el = text();
  reveal.say(el);
  await wait(300);
  expect(tone).not.toHaveBeenCalled();
  layer.style.visibility = '';
  await expect.poll(() => seen(el), { timeout: 3000 }).toBe(WORDS);
  expect(tone).toHaveBeenCalled();
});

test('reduced motion shows the text at once and stays silent', async () => {
  hud.classList.add('reduced-motion');
  const el = text();
  reveal.say(el);
  expect(el.querySelector('.said-word')).toBeNull();
  await wait(150);
  expect(tone).not.toHaveBeenCalled();
});

test('a text that is taken away falls silent', async () => {
  const el = text();
  reveal.say(el);
  await expect.poll(() => tone.mock.calls.length).toBeGreaterThan(0);
  el.remove();
  const heard = tone.mock.calls.length;
  await wait(250);
  expect(tone.mock.calls.length).toBe(heard);
});

test('a story line keeps its time while the HUD is hidden', async () => {
  const barks = createBarks(() => false, reveal);
  layer.append(barks.el);
  const state = { ...initialHudState(), flow: 'playing' as const };
  layer.style.visibility = 'hidden';
  barks.update({ ...state, barks: [{ id: 1, speaker: 'DECK LOG', line: LINE }] } as HudState);
  expect(barks.visibleCount()).toBe(0);
  layer.style.visibility = '';
  barks.update({ ...state, barks: [{ id: 1, speaker: 'DECK LOG', line: LINE }] } as HudState);
  expect(barks.visibleCount()).toBe(1);
  barks.dispose();
});

test('story lines and the loading title use it; the speaker is there from the start', async () => {
  const barks = createBarks(() => false, reveal);
  layer.append(barks.el);
  barks.push('DECK LOG', LINE);
  expect(barks.el.querySelector('.bark-line .said-word')).toBeTruthy();
  expect(barks.el.querySelector('.bark-speaker .said-word')).toBeNull();
  expect(barks.el.querySelector('.bark-line')?.textContent).toBe(LINE);
  barks.dispose();

  const loading = createZonePreloadOverlay(true, tone);
  tone.mockClear();
  await loading.show('SODIUM LIGHTBOX');
  const title = document.querySelector('[data-testid="zone-preload-destination"]');
  expect(title?.textContent).toBe('SODIUM LIGHTBOX');
  await expect.poll(() => tone.mock.calls.length).toBe(2);
  loading.dispose();
});
