import { expect, test } from 'vitest';
import { clear, escapeAction, pop, push, replace, type Stack } from '../../../src/game/hud/menus/stack';

test('push and pop settings above title without mutating earlier values', () => {
  const title = Object.freeze(['title'] as const);
  const opened = push(title, 'settings');
  expect(opened).toEqual(['title', 'settings']);
  expect(pop(opened)).toEqual(title);
  expect(opened).toEqual(['title', 'settings']);
});
test('duplicate push is ignored at any depth', () => {
  const stack: Stack = ['pause', 'settings'];
  expect(push(stack, 'settings')).toBe(stack);
  expect(push(stack, 'pause')).toBe(stack);
});
test('depth limit leaves all four entries intact', () => {
  const full: Stack = ['pause', 'settings', 'confirm', 'confirm2'];
  expect(push(full, 'inventory')).toBe(full);
});
test('replace touches the top only and clear drops every entry', () => {
  const stack: Stack = ['pause', 'settings'];
  expect(replace(stack, 'inventory')).toEqual(['pause', 'inventory']);
  expect(replace(stack, 'pause')).toBe(stack);
  expect(clear(stack)).toEqual([]);
  expect(pop([])).toEqual([]);
});
test('Escape dismisses one modal before the root action', () => {
  expect(escapeAction(['title'])).toBe('ignore');
  expect(escapeAction(['dead'])).toBe('ignore');
  expect(escapeAction(['pause'])).toBe('resume');
  expect(escapeAction([])).toBe('pause');
  let stack: Stack = ['pause', 'settings', 'confirm'];
  for (let i = 0; i < 60; i++) {
    const action = escapeAction(stack, i > 0);
    if (action === 'pop') stack = pop(stack);
  }
  expect(stack).toEqual(['pause', 'settings']);
});
