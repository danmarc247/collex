import { describe, expect, it, vi } from 'vitest';
import { ACTION_NAMES } from '../../../src/engine/input';
import { controlsHelpRows } from '../../../src/game/hud/controlsHelp';

const keysOf = (action: string, binds?: Parameters<typeof controlsHelpRows>[0]) =>
  controlsHelpRows(binds).find((r) => (r.actions as readonly string[]).includes(action))?.keys;

describe('Pause help', () => {
  it('explains every action exactly once and never shows a row without a key', () => {
    const rows = controlsHelpRows();
    expect(rows.flatMap((r) => r.actions).sort()).toEqual([...ACTION_NAMES].sort());
    for (const r of rows) expect(r.keys, r.label).not.toBe('');
  });

  it('shows the skill, map, overview and second dodge keys', () => {
    expect([1, 2, 3, 4].map((n) => keysOf(`skill${n}`))).toEqual(['1', '2', '3', '4']);
    expect(keysOf('dodge')).toBe('Space / Shift');
    const fixed = controlsHelpRows().map((r) => `${r.keys}: ${r.label}`);
    expect(fixed).toEqual(expect.arrayContaining(['M: Local map', 'N: World overview', 'K: Skill loadout']));
  });

  it('follows changed bindings', () => {
    expect(keysOf('stim', { stim: ['KeyR'] })).toBe('R');
  });

  it('leaves out keys that the HUD takes, because they do not reach the action', () => {
    expect(keysOf('camRight')).toBe('Z / X / Middle drag');
    expect(keysOf('camRight', { camRight: ['KeyC'] })).toBe('Z / Middle drag');
    expect(keysOf('inventory')).toBe('I / C');
  });

  it('shows Tab for the inventory where the debug view does not take it', () => {
    vi.stubEnv('DEV', false);
    expect(keysOf('inventory')).toBe('Tab / I / C');
    vi.unstubAllEnvs();
  });
});
