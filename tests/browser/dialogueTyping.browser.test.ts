import { afterEach, expect, test, vi } from 'vitest';
import { createHudStore } from '../../src/game/hud';
import { createConversation } from '../../src/game/hud/conversation';
import type { HudIntents } from '../../src/game/hud/state';
import { createUi } from '../../src/game/hud/ui';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanup.splice(0)) fn();
  vi.restoreAllMocks();
});

function open(reducedMotion = false) {
  const uiSound = vi.fn();
  const dialogueVoice = vi.fn();
  const chooseStory = vi.fn();
  const intents = { uiSound, dialogueVoice, chooseStory } as unknown as HudIntents;
  const dialog = createConversation(createUi(intents), intents);
  document.body.append(dialog.el);
  cleanup.push(() => {
    dialog.dispose?.();
    dialog.el.remove();
  });
  const base = createHudStore().getState();
  const show = (text: string, reduced = reducedMotion) =>
    dialog.update({
      ...base,
      flow: 'playing',
      settings: { ...base.settings, reducedMotion: reduced },
      conversation: {
        lines: [{ speaker: 'solis', line: text }],
        choices: [{ index: 3, text: 'Yes' }],
        mustAnswer: true,
      },
    });
  const skip = dialog.el.querySelector<HTMLButtonElement>('[data-testid=story-skip]');
  if (!skip) throw new Error('Missing Skip button');
  const ticks = () => dialogueVoice.mock.calls.filter(([name]) => name).length;
  return { dialog, show, skip, ticks, chooseStory, dialogueVoice, uiSound };
}

test('the shared conversation types graphemes, preserves layout and stops on completion', async () => {
  const { dialog, show, ticks, skip } = open();
  show('A e\u0301!');
  expect(skip.hidden).toBe(false);
  expect(dialog.el.querySelector('.story-cursor')).toBeTruthy();
  expect(dialog.el.querySelector('.story-line')?.textContent).toContain('A e\u0301!');
  await vi.waitFor(() => expect(skip.hidden).toBe(true));
  expect(ticks()).toBe(3);
  expect(dialog.el.querySelector('.story-cursor')).toBeNull();
});
test('Skip reveals only this page and does not choose or restart on a HUD update', async () => {
  const { dialog, show, skip, ticks, chooseStory, dialogueVoice } = open();
  const text = 'The signal repeats. '.repeat(12);
  show(text);
  await vi.waitFor(() => expect(ticks()).toBeGreaterThan(0));
  const before = ticks();
  skip.click();
  expect(dialogueVoice).toHaveBeenLastCalledWith(null, undefined);
  show(text);
  expect(skip.hidden).toBe(true);
  expect(dialog.el.querySelector('.story-unread')).toBeNull();
  expect(chooseStory).not.toHaveBeenCalled();
  await new Promise((r) => setTimeout(r, 80));
  expect(ticks()).toBe(before);
  dialog.el.querySelector<HTMLButtonElement>('[data-testid=story-choice-0]')?.click();
  expect(chooseStory).toHaveBeenCalledWith(3);
});
test('reduced motion, replacing a page, and disposal stop the previous reveal', async () => {
  const { dialog, show, skip, ticks } = open(true);
  show('Instant');
  expect(skip.hidden).toBe(true);
  show('Incoming transmission', false);
  expect(skip.hidden).toBe(false);
  show('Incoming transmission', true);
  expect(skip.hidden).toBe(true);
  show('Different text', false);
  dialog.dispose?.();
  await new Promise((r) => setTimeout(r, 90));
  expect(ticks()).toBe(0);
});

test('skip on a multi-speaker page keeps Continue separate and closing cancels the next page', async () => {
  const { dialog, skip, chooseStory, ticks } = open();
  const base = createHudStore().getState();
  dialog.update({
    ...base,
    flow: 'playing',
    settings: { ...base.settings, reducedMotion: false },
    conversation: {
      lines: Array.from({ length: 5 }, (_, i) => ({
        speaker: i % 2 ? 'stage' : 'k04',
        line: `Transmission ${i}`,
      })),
      choices: [{ index: 2, text: 'Go' }],
    },
  });
  expect(dialog.el.querySelectorAll('.story-waiting')).toHaveLength(3);
  skip.click();
  const next = dialog.el.querySelector<HTMLButtonElement>('[data-testid=story-continue]');
  expect(next).toBeTruthy();
  expect(dialog.el.querySelectorAll('.story-waiting')).toHaveLength(0);
  expect(chooseStory).not.toHaveBeenCalled();
  next?.click();
  expect(skip.hidden).toBe(false);
  expect(dialog.el.querySelector('.story-line')?.textContent).toContain('Transmission 4');
  dialog.close();
  await new Promise((r) => setTimeout(r, 80));
  expect(ticks()).toBe(0);
});

test('Page playback follows speakers and Reveal ends silently', async () => {
  const { dialog, skip, dialogueVoice, uiSound } = open();
  const base = createHudStore().getState();
  dialog.update({
    ...base,
    flow: 'playing',
    settings: { ...base.settings, reducedMotion: false },
    conversation: {
      lines: [
        { speaker: 'gaffer', line: 'A' },
        { speaker: 'stage', line: 'Wait' },
        { speaker: 'k04', line: 'B!' },
      ],
      choices: [],
    },
  });
  await vi.waitFor(() => expect(skip.hidden).toBe(true));
  expect(dialogueVoice.mock.calls.filter(([name]) => name)).toEqual([
    ['MARGUERITE OKONKWO-BELL', 'A'],
    ['K-04', 'B'],
    ['K-04', '!'],
  ]);
  expect(dialogueVoice).toHaveBeenLastCalledWith(null, undefined);
  expect(uiSound).not.toHaveBeenCalledWith('typing');
});
