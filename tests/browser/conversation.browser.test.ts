import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { LINE_REVEAL_MS } from '../../src/game/hud/conversation';
import type { ConversationView, HudIntents, HudState } from '../../src/game/hud/state';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let chosen: number[];
let flows: string[];

const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const open = () => {
  const el = host.querySelector<HTMLElement>('[data-testid=conversation-panel]');
  return !!el && !el.hidden;
};
const talk = (): ConversationView => ({
  lines: [
    { speaker: 'merchant', line: 'Everything is final.' },
    { speaker: 'merchant', line: 'Receipts are also final.' },
    { speaker: 'k04', line: 'Noted.' },
  ],
  choices: [
    { index: 0, text: 'How many coffees?' },
    { index: 1, text: 'Nothing.' },
  ],
});
const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  chosen = [];
  flows = [];
  const intents: HudIntents = {
    command: () => {},
    flow: (a) => flows.push(a),
    openStation: () => {},
    toggleInventory: () => {},
    chooseStory: (i) => chosen.push(i),
    settings: () => {},
    uiSound: () => {},
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
  store.setState({ flow: 'playing' });
});
afterEach(() => {
  hud.dispose();
  host.remove();
  vi.useRealTimers();
});

describe('story conversation panel', () => {
  test('Talks open at their station: the panel opens with a dialog role and takes input from the game', () => {
    expect(open()).toBe(false);
    expect(hud.capturesInput()).toBe(false);
    store.setState({ conversation: talk() });
    expect(open()).toBe(true);
    const dlg = q('[data-testid=conversation-panel]');
    expect(dlg.getAttribute('role')).toBe('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(q('[data-testid=conv-log]').getAttribute('role')).toBe('log');
    expect(q('[data-testid=conv-replies]').getAttribute('role')).toBe('group');
    expect(hud.capturesInput()).toBe(true);
  });

  test('lines appear one at a time, then the numbered replies', () => {
    store.setState({ conversation: talk() });
    const lines = () => host.querySelectorAll('.conv-line').length;
    expect(lines()).toBe(1);
    expect(q('[data-testid=conv-replies]').hidden).toBe(true);
    vi.advanceTimersByTime(LINE_REVEAL_MS);
    expect(lines()).toBe(2);
    vi.advanceTimersByTime(LINE_REVEAL_MS);
    expect(lines()).toBe(3);
    expect(q('[data-testid=conv-replies]').hidden).toBe(false);
    expect(q('[data-testid=conv-choice-1]').textContent).toBe('1. How many coffees?');
    expect(q('[data-testid=conv-choice-2]').textContent).toBe('2. Nothing.');
    expect(document.activeElement).toBe(q('[data-testid=conv-choice-1]'));
  });

  test('Choices advance the conversation: clicking a reply sends its story index', () => {
    store.setState({ conversation: talk() });
    vi.advanceTimersByTime(LINE_REVEAL_MS * 3);
    q<HTMLButtonElement>('[data-testid=conv-choice-2]').click();
    expect(chosen).toEqual([1]);
  });

  test('keys 1 to 9 pick a reply; the first press during the reveal only shows the rest', () => {
    store.setState({ conversation: talk() });
    key('2');
    expect(chosen).toEqual([]);
    expect(host.querySelectorAll('.conv-line').length).toBe(3);
    key('2');
    key('3'); // no third reply
    expect(chosen).toEqual([1]);
  });

  test('arrow keys move focus between replies', () => {
    store.setState({ conversation: talk() });
    vi.advanceTimersByTime(LINE_REVEAL_MS * 3);
    key('ArrowDown');
    expect(document.activeElement).toBe(q('[data-testid=conv-choice-2]'));
    key('ArrowDown');
    expect(document.activeElement).toBe(q('[data-testid=conv-choice-1]'));
    key('ArrowUp');
    expect(document.activeElement).toBe(q('[data-testid=conv-choice-2]'));
  });

  test('A finished conversation waits to be closed: a close button, Esc and then the panel ends', () => {
    store.setState({ conversation: { lines: [{ speaker: 'merchant', line: 'Three.' }], choices: [] } });
    q<HTMLButtonElement>('[data-testid=conv-close]').click();
    expect(chosen).toEqual([0]);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(chosen).toEqual([0, 0]);
    store.setState({ conversation: null });
    expect(open()).toBe(false);
    expect(hud.capturesInput()).toBe(false);
  });

  test('a new conversation state restarts the reveal; null closes the panel', () => {
    store.setState({ conversation: talk() });
    vi.advanceTimersByTime(LINE_REVEAL_MS * 3);
    store.setState({
      conversation: { lines: [{ speaker: 'merchant', line: 'Three.' }], choices: talk().choices },
    });
    expect(host.querySelectorAll('.conv-line').length).toBe(1);
    expect(q('[data-testid=conv-choice-1]')).toBeTruthy();
    store.setState({ conversation: null });
    expect(open()).toBe(false);
  });

  test('the panel is hidden while paused, and Esc with replies pauses', () => {
    store.setState({ conversation: talk() });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(flows).toEqual(['pause']);
    store.setState({ flow: 'paused' });
    expect(open()).toBe(false);
  });

  test('reduced motion shows every line at once', () => {
    store.setState({ settings: { ...store.getState().settings, reducedMotion: true } });
    store.setState({ conversation: talk() });
    expect(host.querySelectorAll('.conv-line').length).toBe(3);
  });
});
