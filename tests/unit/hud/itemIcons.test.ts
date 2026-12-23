/**
 * Item icons (OpenSpec change item-icons): the data table of the line-icon set and its lookup.
 * Node only: the table is plain data, the DOM builder is covered by the browser test.
 */
import { describe, expect, test } from 'vitest';
import { ICON_SET, type IconData, iconData } from '../../../src/game/hud/itemIcons';
import { BASES, GEMS, PROP_BRICK_BASE } from '../../../src/sim/items/bases';
import { ITEM_SLOTS, WEAPON_CLASSES } from '../../../src/sim/items/types';

/** Absolute coordinates named by an SVG path: only absolute commands are allowed in the set. */
function pathPoints(d: string): [number, number][] {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const pts: [number, number][] = [];
  let cmd = '';
  let x = 0;
  let y = 0;
  let i = 0;
  const num = (): number => {
    const t = tokens[i++];
    if (t === undefined || /[A-Za-z]/.test(t)) throw new Error(`path ${d}: number expected at ${i}`);
    return Number(t);
  };
  while (i < tokens.length) {
    const t = tokens[i] as string;
    if (/[A-Za-z]/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z') continue;
    }
    if (cmd !== cmd.toUpperCase()) throw new Error(`path ${d}: relative command ${cmd}`);
    switch (cmd) {
      case 'M':
      case 'L':
        x = num();
        y = num();
        pts.push([x, y]);
        break;
      case 'H':
        x = num();
        pts.push([x, y]);
        break;
      case 'V':
        y = num();
        pts.push([x, y]);
        break;
      case 'C':
        for (let k = 0; k < 3; k++) {
          x = num();
          y = num();
          pts.push([x, y]);
        }
        break;
      case 'Q':
        for (let k = 0; k < 2; k++) {
          x = num();
          y = num();
          pts.push([x, y]);
        }
        break;
      case 'A': {
        const rx = num();
        const ry = num();
        num();
        num();
        num();
        x = num();
        y = num();
        pts.push([x, y], [x - rx, y], [x + rx, y], [x, y - ry], [x, y + ry]);
        break;
      }
      default:
        throw new Error(`path ${d}: unsupported command ${cmd}`);
    }
  }
  return pts;
}

function allPoints(icon: IconData): [number, number][] {
  const pts = pathPoints(icon.d);
  for (const c of icon.circles) pts.push([c.cx - c.r, c.cy - c.r], [c.cx + c.r, c.cy + c.r]);
  if (icon.accent) {
    if ('d' in icon.accent) pts.push(...pathPoints(icon.accent.d));
    else {
      const c = icon.accent;
      pts.push([c.cx - c.r, c.cy - c.r], [c.cx + c.r, c.cy + c.r]);
    }
  }
  return pts;
}

const itemKeys = [
  ...BASES.map((b) => ({ base: b.id, kind: b.kind as string, cls: b.weaponClass })),
  ...GEMS.map((g) => ({ base: g.id, kind: g.kind as string, cls: null })),
  { base: PROP_BRICK_BASE, kind: 'prop', cls: null },
];

/** The dashed drawing of an empty equipment slot, as the review sheet lists it. */
const emptySlot = (slot: string) => {
  const entry = ICON_SET.find((e) => e.data.key === `slot:${slot}`);
  if (!entry) throw new Error(`no placeholder for ${slot}`);
  return entry.data;
};

describe('item icons', () => {
  test('Every base has its own icon: each base, gem, cue and the brick has an entry and no two drawings match', () => {
    expect(itemKeys).toHaveLength(36);
    const seen = new Map<string, string>();
    for (const k of itemKeys) {
      const icon = iconData(k.base, k.kind as never, k.cls);
      expect(icon.key, `${k.base} must have its own drawing`).toBe(k.base);
      const sig = JSON.stringify([icon.d, icon.circles, icon.accent]);
      expect(seen.get(sig), `${k.base} draws the same as ${seen.get(sig)}`).toBeUndefined();
      seen.set(sig, k.base);
    }
    for (const slot of ITEM_SLOTS) {
      const s = emptySlot(slot);
      const sig = JSON.stringify([s.d, s.circles, s.accent]);
      expect(seen.has(sig)).toBe(false);
      seen.set(sig, slot);
    }
  });

  test('Unknown base falls back to its kind: weapon class, slot or gem kind, without throwing', () => {
    for (const cls of WEAPON_CLASSES) {
      const icon = iconData('no_such_base', 'weapon', cls);
      const first = BASES.find((b) => b.weaponClass === cls);
      expect(icon.key).toBe(first?.id);
    }
    for (const kind of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
      expect(iconData('nope', kind, null).key).toBe(BASES.find((b) => b.kind === kind)?.id);
    }
    expect(iconData('nope', 'lens', null).key).toBe(GEMS.find((g) => g.kind === 'lens')?.id);
    expect(iconData('nope', 'cue', null).key).toBe(GEMS.find((g) => g.kind === 'cue')?.id);
    expect(iconData('nope', 'prop', null).key).toBe(PROP_BRICK_BASE);
    expect(iconData('nope', 'weapon', null).key).toBe('slot:weapon');
  });

  test('Empty slot placeholder: every equipment slot has a dashed placeholder with no accent', () => {
    for (const slot of ITEM_SLOTS) {
      const icon = emptySlot(slot);
      expect(icon.dashed).toBe(true);
      expect(icon.accent).toBeNull();
    }
    for (const k of itemKeys) expect(iconData(k.base, k.kind as never, k.cls).dashed).toBe(false);
  });

  test('Drawings stay inside the live area: every coordinate lies in 2..22', () => {
    for (const icon of ICON_SET.map((e) => e.data)) {
      for (const [x, y] of allPoints(icon)) {
        expect(x, `${icon.key} x`).toBeGreaterThanOrEqual(2);
        expect(x, `${icon.key} x`).toBeLessThanOrEqual(22);
        expect(y, `${icon.key} y`).toBeGreaterThanOrEqual(2);
        expect(y, `${icon.key} y`).toBeLessThanOrEqual(22);
      }
    }
  });

  test('One stroke, one colour: at most one accent, circles only as stroked outlines, a path per icon', () => {
    expect(ICON_SET).toHaveLength(36 + ITEM_SLOTS.length);
    for (const { data } of ICON_SET) {
      expect(data.d.length).toBeGreaterThan(0);
      // The accent is one shape: a path with a single closed subpath, or one circle.
      if (data.accent && 'd' in data.accent) expect(data.accent.d.match(/M/g)).toHaveLength(1);
      for (const c of data.circles) expect(c.r).toBeGreaterThan(0);
    }
  });
});
