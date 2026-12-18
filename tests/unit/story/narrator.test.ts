import { describe, expect, test } from 'vitest';
import { createNarrator } from '../../../src/game/story/narrator';
import { ECHO_TUNING, echoBeat } from '../../../src/game/story/table';
import { Clock, Run } from '../../../src/sim/traits';
import { makeSim } from '../sim/helpers';
import { json } from './helpers';

function hubSim() {
  const sim = makeSim({ scene: 'hub' });
  sim.world.set(Run, { sectorsCleared: 1 });
  return sim;
}

describe('narrator conversation (HUD adapter)', () => {
  test('Talks open at their station: greeting the merchant opens chapter 2 as a conversation with 3 choices', () => {
    const sim = hubSim();
    const n = createNarrator(json, 7, null);
    expect(n.conversation()).toBeNull();
    // The panel shows the lines, so only the title card comes back (the HUD shows it as a card).
    expect(n.greet(sim, 'merchant').map((l) => l.card)).toEqual(['CHAPTER TWO: THE FOURTH COFFEE']);
    const c = n.conversation();
    expect(c).not.toBeNull();
    expect(c?.choices).toHaveLength(3);
    expect(c?.lines.length).toBeGreaterThan(0);
    expect(n.conversation()).toBe(c); // same object until the story moves
  });

  test('Choices advance the conversation: choose(0) replaces lines, an unoffered index changes nothing', () => {
    const sim = hubSim();
    const n = createNarrator(json, 7, null);
    n.greet(sim, 'merchant');
    const before = n.conversation();
    n.choose(0);
    const after = n.conversation();
    expect(after).not.toBe(before);
    expect(after?.lines.map((l) => l.line).join(' ')).toMatch(/Three\./);
    n.choose(99);
    expect(n.conversation()).toBe(after);
  });

  test('A finished conversation waits to be closed: empty choices stay readable, one more choose closes it', () => {
    const sim = hubSim();
    const n = createNarrator(json, 7, null);
    n.greet(sim, 'merchant');
    let guard = 0;
    while ((n.conversation()?.choices.length ?? 0) > 0 && guard++ < 50) {
      n.choose(n.conversation()?.choices[0]?.index ?? 0);
    }
    const done = n.conversation();
    expect(done?.choices).toEqual([]);
    expect(done?.lines.length).toBeGreaterThan(0);
    n.choose(0);
    expect(n.conversation()).toBeNull();
  });

  test('Barks are suppressed while a conversation is open: update returns no lines', () => {
    const sim = hubSim();
    const n = createNarrator(json, 7, null);
    n.greet(sim, 'merchant');
    const wake = { type: 'wake', pack: 1, x: 0, z: 0, count: 4 } as const;
    expect(n.update(sim, [wake])).toEqual([]);
  });

  test('Conversation survives save: a restored narrator shows the same conversation', () => {
    const sim = hubSim();
    const a = createNarrator(json, 7, null);
    a.greet(sim, 'merchant');
    const saved = a.save();
    expect(saved).not.toBeNull();
    const b = createNarrator(json, 7, saved);
    expect(b.conversation()).toEqual(a.conversation());
  });
});

describe('narrator title cards and echo lines', () => {
  test('Talk chapters give their card once while the panel tells the rest', () => {
    const sim = hubSim();
    const n = createNarrator(json, 7, null);
    const lines = n.greet(sim, 'merchant');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
    expect(lines[0]?.speaker).toBe('titlecard');
    expect(n.conversation()?.choices).toHaveLength(3);
    // Opening the panel again does not show the card again.
    expect(n.greet(sim, 'merchant')).toEqual([]);
  });

  test('A take returns its title card first through update', () => {
    const sim = makeSim({ scene: 'tenement' });
    sim.world.set(Run, { sectorsCleared: 0 });
    const n = createNarrator(json, 7, null);
    sim.world.set(Clock, { tick: 600 });
    const lines = n.update(sim, []);
    expect(lines[0]?.card).toBe('CHAPTER ONE: TAKE FORTY-ONE');
    expect(lines[0]?.sfx).toBe('slate');
  });

  test('Echo lines are empty before an ending is set', () => {
    const n = createNarrator(json, 7, null);
    expect(n.echo?.()).toEqual([]);
  });

  test('Echo lines follow the beats: start at 12 s, step every 6 s and stop at the sixth line', () => {
    expect(echoBeat(0)).toBe(-1);
    expect(echoBeat(Number.NaN)).toBe(-1);
    expect(echoBeat(ECHO_TUNING.startS)).toBe(0);
    expect(echoBeat(ECHO_TUNING.startS + ECHO_TUNING.everyS - 0.01)).toBe(0);
    expect(echoBeat(ECHO_TUNING.startS + ECHO_TUNING.everyS)).toBe(1);
    expect(echoBeat(200)).toBe(ECHO_TUNING.count - 1);
  });
});
