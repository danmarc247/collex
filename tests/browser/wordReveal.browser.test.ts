/** Change overlay-word-reveal: texts over the game appear word by word, with one soft tone per word. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import '../../src/game/hud/hud.css';
import { initialHudState } from '../../src/game/hud';
import { createBarks } from '../../src/game/hud/barks';
import { createDialogueTyping } from '../../src/game/hud/dialogueTyping';
import type { HudState } from '../../src/game/hud/state';
import { createWordReveal, WORD_REVEAL, type WordReveal } from '../../src/game/hud/wordReveal';
import { createZonePreloadOverlay } from '../../src/game/overlays/zonePreloadOverlay';

const LINE = 'Cycle forty-one. Recovered black-box audio from the drainage conduit.';
const WORDS = LINE.split(' ').length;
let hud: HTMLElement;
let layer: HTMLElement;
let reveal: WordReveal;
const tone = vi.fn();
/** Longer than any text here needs, with the fade of its last word. */
const DONE = 2000;
/**
 * How many words show `ms` after the text began. The fades are set to that moment: a busy machine
 * may draw no picture for seconds, and then they stand still.
 */
const seenAt = (el: Element, ms: number) =>
  [...el.querySelectorAll('.said-word')].filter((word) => {
    for (const fade of word.getAnimations()) {
      fade.pause();
      fade.currentTime = ms;
    }
    return Number(getComputedStyle(word).opacity) > 0.5;
  }).length;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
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
  vi.useRealTimers();
});
function text(line = LINE): HTMLElement {
  const el = document.createElement('p');
  el.textContent = line;
  layer.append(el);
  return el;
}

test('words appear one after another with one tone each, and the text itself never changes', () => {
  const el = text();
  const height = el.getBoundingClientRect().height;
  reveal.say(el);
  expect(el.textContent).toBe(LINE);
  expect(el.getBoundingClientRect().height).toBe(height);
  expect(el.classList.contains('said-waiting')).toBe(false);
  expect(seenAt(el, 0)).toBe(0);
  const third = seenAt(el, 3 * WORD_REVEAL.wordMs);
  expect(third).toBeGreaterThan(0);
  expect(third).toBeLessThan(WORDS);
  expect(seenAt(el, DONE)).toBe(WORDS);
  vi.advanceTimersByTime(3 * WORD_REVEAL.wordMs);
  expect(tone.mock.calls.length).toBeGreaterThan(0);
  expect(tone.mock.calls.length).toBeLessThan(WORDS);
  vi.advanceTimersByTime(DONE);
  expect(tone).toHaveBeenCalledTimes(WORDS);
});

test('a text in a flex box keeps the spaces between its words', () => {
  const el = text('EXIT GATE UNLOCKED');
  el.style.display = 'inline-flex';
  const width = el.getBoundingClientRect().width;
  reveal.say(el);
  expect(el.getBoundingClientRect().width).toBeCloseTo(width, 0);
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

test('a covered text waits in silence and starts when it can be seen', () => {
  layer.style.visibility = 'hidden';
  const el = text();
  reveal.say(el);
  vi.advanceTimersByTime(DONE);
  expect(tone).not.toHaveBeenCalled();
  expect(el.classList.contains('said-waiting')).toBe(true);
  layer.style.visibility = '';
  vi.advanceTimersByTime(DONE);
  expect(el.classList.contains('said-waiting')).toBe(false);
  expect(seenAt(el, DONE)).toBe(WORDS);
  expect(tone).toHaveBeenCalledTimes(WORDS);
});

test('reduced motion shows the text at once and stays silent', () => {
  hud.classList.add('reduced-motion');
  const el = text();
  reveal.say(el);
  expect(el.querySelector('.said-word')).toBeNull();
  vi.advanceTimersByTime(DONE);
  expect(tone).not.toHaveBeenCalled();
});

test('a text that is taken away falls silent', () => {
  const el = text();
  reveal.say(el);
  vi.advanceTimersByTime(2 * WORD_REVEAL.wordMs);
  const heard = tone.mock.calls.length;
  expect(heard).toBeGreaterThan(0);
  el.remove();
  vi.advanceTimersByTime(DONE);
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
  const shown = loading.show('SODIUM LIGHTBOX');
  await vi.advanceTimersByTimeAsync(DONE);
  await shown;
  const title = document.querySelector('[data-testid="zone-preload-destination"]');
  expect(title?.textContent).toBe('SODIUM LIGHTBOX');
  vi.advanceTimersByTime(DONE);
  expect(tone).toHaveBeenCalledTimes(2);
  loading.dispose();
});
