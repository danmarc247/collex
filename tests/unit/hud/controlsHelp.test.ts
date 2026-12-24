import { describe, expect, it } from 'vitest';
import { ACTION_NAMES, DEFAULT_BINDINGS } from '../../../src/engine/input';
import { HUB_SHORTCUTS } from '../../../src/game/game/hubShortcuts.data';
import { controlsHelpRows } from '../../../src/game/hud/controlsHelp';
import { HUD_KEYS } from '../../../src/game/hud/hudKeys';

const keysOf = (action: string, binds?: Parameters<typeof controlsHelpRows>[0]) =>
  controlsHelpRows(binds).find((r) => (r.actions as readonly string[]).includes(action))?.keys;

describe('Pause help', () => {
  it('explains every action exactly once and never shows a row without a key', () => {
    const rows = controlsHelpRows();
    expect(rows.flatMap((r) => r.actions).sort()).toEqual([...ACTION_NAMES].sort());
    for (const r of rows) expect(r.keys, r.label).not.toBe('');
  });

  it('shows the skill, map, overview, dodge and stand-still keys', () => {
    expect([1, 2, 3, 4].map((n) => keysOf(`skill${n}`))).toEqual(['1', '2', '3', '4']);
    expect(keysOf('dodge')).toBe('Space');
    expect(keysOf('standGround')).toBe('Shift');
    const fixed = controlsHelpRows().map((r) => `${r.keys}: ${r.label}`);
    expect(fixed).toEqual(expect.arrayContaining(['M: Local map', 'N: World overview', 'K: Skill loadout']));
  });

  it('follows changed bindings', () => {
    expect(keysOf('stim', { stim: ['KeyR'] })).toBe('R');
  });

  it('gives a HUD key to the action the player bound to it', () => {
    const lines = (binds?: Parameters<typeof controlsHelpRows>[0]) =>
      controlsHelpRows(binds).map((r) => `${r.keys}: ${r.label}`);
    expect(keysOf('camRight')).toBe('Z / X / Middle drag');
    expect(keysOf('camRight', { camRight: ['KeyC'] })).toBe('Z / C / Middle drag');
    expect(keysOf('inventory')).toBe('I / C');
    expect(keysOf('inventory', { camRight: ['KeyC'] })).toBe('I');
    expect(keysOf('stim', { stim: ['KeyK'] })).toBe('K');
    expect(lines({ stim: ['KeyK'] })).not.toContain('K: Skill loadout');
    expect(lines({ stim: ['KeyK'] })).toContain('M: Local map');
    expect(keysOf('inventory', { inventory: ['KeyM'] })).toBe('M / I / C');
    expect(lines({ inventory: ['KeyM'] })).not.toContain('M: Local map');
  });

  it('One key, one meaning: no default key is used twice, and only I (inventory in both) is also a HUD key', () => {
    const codes = Object.values(DEFAULT_BINDINGS).flat();
    expect(codes.filter((c, i) => codes.indexOf(c) !== i)).toEqual([]);
    // Tab is the debug console's key in dev builds.
    expect(codes.filter((c) => [...HUD_KEYS, 'Tab'].includes(c))).toEqual(['KeyI']);
    const reserved = [...HUD_KEYS, 'Tab', ...HUB_SHORTCUTS.map((s) => s.code)];
    expect(new Set(reserved).size).toBe(reserved.length);
    expect(codes.filter((c) => reserved.includes(c))).toEqual(['KeyI']);
    expect(DEFAULT_BINDINGS.inventory).toEqual(['KeyI']);
  });
});
