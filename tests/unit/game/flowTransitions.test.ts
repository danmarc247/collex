import { describe, expect, test } from 'vitest';
import { createFlow, type FlowEvent } from '../../../src/game/flow';

const at = (...events: FlowEvent['type'][]) => {
  const f = createFlow(false);
  for (const type of events) f.send({ type });
  return f;
};

describe('app flow edges', () => {
  test('events that do not apply to a state are ignored', () => {
    for (const type of ['PAUSE', 'RESUME', 'DIED', 'RESPAWN', 'TITLE'] as const) {
      expect(at(type).state).toBe('title');
    }
    expect(at('START', 'PAUSE', 'START').state).toBe('paused');
    expect(at('START', 'DIED', 'RESUME').state).toBe('dead');
    expect(at('START', 'DIED', 'PAUSE').state).toBe('dead');
  });

  test('death while paused wins; title is reachable from every in-game state', () => {
    expect(at('START', 'PAUSE', 'DIED').state).toBe('dead');
    expect(at('START', 'TITLE').state).toBe('title');
    expect(at('START', 'PAUSE', 'TITLE').state).toBe('title');
    expect(at('START', 'DIED', 'TITLE').state).toBe('title');
  });

  test('createFlow(true) skips the title; unsubscribe stops notifications', () => {
    const f = createFlow(true);
    expect(f.state).toBe('playing');
    const seen: string[] = [];
    const off = f.subscribe((s) => seen.push(s));
    f.send({ type: 'PAUSE' });
    off();
    f.send({ type: 'RESUME' });
    expect(seen).toEqual(['paused']);
  });
});
