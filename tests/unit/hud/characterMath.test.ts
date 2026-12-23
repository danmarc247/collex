import { describe, expect, test } from 'vitest';
import {
  affixRange,
  type Equipped,
  fmt1,
  fmtSigned1,
  radarDomain,
  radarValues,
  sheetDeltas,
  swapped,
  waterfall,
  weaponBaseDamage,
  xpProgress,
} from '../../../src/game/hud/character/characterMath';
import {
  arc,
  curveLinearClosed,
  interpolateNumber,
  interpolateNumberArray,
  lineRadial,
  scaleLinear,
  select,
} from '../../../src/game/hud/character/d3Adapter';
import { deriveModel } from '../../../src/game/hud/character/model';
import { BONES, forwardKinematics, POSES, SLOT_POSE } from '../../../src/game/hud/character/skeleton';
import { easeCubicOut } from '../../../src/game/hud/character/ticker';
import { sheet } from '../../../src/sim/items';
import type { Item, ItemSlot } from '../../../src/sim/items/types';

function item(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Item ${id}`,
    tier: 3,
    level: 5,
    weaponClass: 'halberd',
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 1,
    ...over,
  };
}

const empty = (): Record<ItemSlot, Item | null> => ({
  weapon: null,
  head: null,
  chest: null,
  gloves: null,
  boots: null,
  lanyard: null,
});

const BUILD = { damage: 24, damagePct: 25, critPct: 8, critDamagePct: 25 };

describe('Damage waterfall', () => {
  test('Worked example: level 11 reads 20.0, +4.0, +19.2, +10.8, +10.8 and 64.8', () => {
    const wf = waterfall(BUILD, 20, 11, 'halberd', true);
    expect(wf.segments.map((s) => s.key)).toEqual(['base', 'flat', 'level', 'pct', 'crit']);
    expect(wf.segments.map((s, i) => (i === 0 ? fmt1(s.value) : fmtSigned1(s.value)))).toEqual([
      '20.0',
      '+4.0',
      '+19.2',
      '+10.8',
      '+10.8',
    ]);
    expect(fmt1(wf.expected)).toBe('64.8');
    // Segments are consecutive on one running total.
    for (let i = 1; i < wf.segments.length; i++) {
      expect(wf.segments[i]?.from).toBeCloseTo(wf.segments[i - 1]?.to ?? Number.NaN, 9);
    }
  });

  test('Level 1: the level segment reads +0.0 and the expected hit 36.0', () => {
    const wf = waterfall(BUILD, 20, 1, 'halberd', true);
    expect(fmtSigned1(wf.segments[2]?.value ?? Number.NaN)).toBe('+0.0');
    expect(fmt1(wf.expected)).toBe('36.0');
  });

  test('Crit chance is capped at 100 %', () => {
    const wf = waterfall({ damage: 10, critPct: 500 }, 10, 1, 'baton', true);
    expect(wf.critChance).toBe(1);
    expect(wf.expected).toBeCloseTo(10 * 1.75, 9);
  });

  test('weapon base excludes flat damage affixes and applies calibration', () => {
    const w = item(1, {
      stats: { damage: 20 },
      calibration: 5,
      affixes: [{ id: 'flat_damage', stat: 'damage', value: 4, paradox: false }],
    });
    expect(weaponBaseDamage(w)).toBeCloseTo(26, 9);
    expect(weaponBaseDamage(null)).toBe(0);
  });
});

describe('Stat radar', () => {
  test('Mitigation axis: 100 armour reads 50 %', () => {
    expect(radarValues({ armor: 100 }, 0, 1, 'baton', false)[3]).toBeCloseTo(50, 9);
  });

  test('Health axis: level 6 base 160, +40 retention 200', () => {
    expect(radarValues({}, 0, 6, 'baton', false)[4]).toBe(160);
    expect(radarValues({ retention: 40 }, 0, 6, 'baton', false)[4]).toBe(200);
  });

  test('one shared scale per axis, never below the floor', () => {
    const small = radarValues({}, 0, 1, 'baton', false);
    const big = radarValues({ retention: 900 }, 0, 1, 'baton', false);
    const dom = radarDomain([small, big]);
    expect(dom[4]).toBeCloseTo(1000 * 1.1, 6);
    expect(radarDomain([small])[4]).toBe(250);
  });

  test('model: base is the bare character, preview only while an item is previewed', () => {
    const eq = { ...empty(), weapon: item(1, { stats: { damage: 24 } }) };
    const hover = item(2, { stats: { damage: 30, critPct: 10 } });
    const s = {
      equipped: eq,
      character: { level: 1, xp: 0, xpNext: 100, weaponClass: 'halberd' as const, hasWeapon: true },
    };
    expect(deriveModel(s, null).radar.preview).toBeNull();
    const m = deriveModel(s, hover);
    expect(m.radar.preview?.[0]).toBeGreaterThan(m.radar.build[0]);
    expect(m.preview?.waterfall.expected).toBeGreaterThan(m.current.expected);
  });
});

describe('Compare deltas', () => {
  // The deltas the character screen shows: the sheet with the item swapped in against the sheet now.
  const compare = (equipped: Equipped, hover: Item) => {
    const next = swapped(equipped, hover);
    return next ? sheetDeltas(sheet(equipped), sheet(next)) : [];
  };

  test('Weapon swap: ▲ +6 Damage and ▲ +10 Crit chance %, nothing else', () => {
    const eq = { ...empty(), weapon: item(1, { stats: { damage: 24 } }) };
    const hover = item(2, { stats: { damage: 30, critPct: 10 } });
    expect(compare(eq, hover)).toEqual([
      { stat: 'damage', delta: 6 },
      { stat: 'critPct', delta: 10 },
    ]);
  });

  test('Nothing equipped in the slot: boots with +5 armour read +5 Armor', () => {
    const boots = item(3, {
      kind: 'boots',
      weaponClass: null,
      affixes: [{ id: 'flat_armor', stat: 'armor', value: 5, paradox: false }],
    });
    expect(compare(empty(), boots)).toEqual([{ stat: 'armor', delta: 5 }]);
  });

  test('gems and the prop brick have no slot and no deltas', () => {
    expect(compare(empty(), item(4, { kind: 'lens', stats: { critPct: 5 } }))).toEqual([]);
  });
});

describe('Affix range bars', () => {
  test('Range bar: level 11 retention 8..20 growth 0.15 rolled 35 spans 20..50, mark at 50 %', () => {
    const r = affixRange({ id: 'retention', stat: 'retention', value: 35, paradox: false }, 11);
    expect(r).toMatchObject({ min: 20, max: 50, paradox: false, known: true });
    expect(r.t).toBeCloseTo(0.5, 9);
  });

  test('Paradox affix: bar spans 2 to 3.5 times the scaled maximum', () => {
    const r = affixRange({ id: 'paradox_retention', stat: 'retention', value: 55, paradox: true }, 1);
    expect(r).toMatchObject({ min: 40, max: 70, paradox: true });
    expect(r.t).toBeCloseTo(0.5, 9);
  });

  test('unknown affix ids draw no bar', () => {
    expect(affixRange({ id: 'gone', stat: 'armor', value: 3, paradox: false }, 4).known).toBe(false);
  });
});

describe('XP ring', () => {
  test('Partial level: level 3 with 78 of 149 XP is 52 %, LV 03', () => {
    const p = xpProgress(3, 78, 149);
    expect(p.pct).toBe(52);
    expect(p.frac).toBeCloseTo(78 / 149, 9);
  });

  test('Level cap: level 29 still gains XP and level 30 is full', () => {
    expect(xpProgress(29, 0, 1).atCap).toBe(false);
    expect(xpProgress(30, 0, 1)).toEqual({ frac: 1, pct: 100, atCap: true });
  });
});

describe('Avatar skeleton', () => {
  test('Forward kinematics: lengths 10 and 10 at 0 and 90 degrees end at (10, 10)', () => {
    const placed = forwardKinematics(
      [
        { id: 'a', parent: null, len: 10 },
        { id: 'b', parent: 'a', len: 10 },
      ],
      { a: 0, b: 90 },
      { x: 0, y: 0 },
    );
    const b = placed.get('b');
    expect(b?.x1).toBeCloseTo(10, 9);
    expect(b?.y1).toBeCloseTo(10, 9);
  });

  test('every pose places every bone; parents come before children', () => {
    const seen = new Set<string>();
    for (const b of BONES) {
      if (b.parent) expect(seen.has(b.parent)).toBe(true);
      seen.add(b.id);
    }
    for (const pose of Object.values(POSES)) {
      const placed = forwardKinematics(BONES, pose, { x: 0, y: 0 }, -90);
      expect(placed.size).toBe(BONES.length);
      // The head stays above the pelvis in every pose.
      expect(placed.get('head')?.y1 ?? 0).toBeLessThan(-30);
    }
  });

  test('Slot pose: the weapon slot moves to strike and marks the weapon bone', () => {
    expect(SLOT_POSE.weapon).toBe('strike');
    const bonesOf = (slot: ItemSlot) => BONES.filter((b) => b.slot === slot).map((b) => b.id);
    expect(bonesOf('weapon')).toEqual(['weapon']);
    expect(bonesOf('boots')).toEqual(['shinL', 'footL', 'shinR', 'footR']);
  });
});

describe('HUD D3 adapter', () => {
  test('re-exports narrow d3-* helpers for character screen charts and easing', () => {
    expect(easeCubicOut(0)).toBe(0);
    expect(easeCubicOut(1)).toBe(1);
    expect(interpolateNumber(0, 10)(0.5)).toBe(5);
    expect(interpolateNumberArray([0, 10], [10, 20])(0.5)).toEqual([5, 15]);
    expect(scaleLinear().domain([0, 10]).range([0, 100])(5)).toBe(50);
    expect(typeof select).toBe('function');
    expect(typeof arc).toBe('function');
    expect(typeof lineRadial).toBe('function');
    expect(typeof curveLinearClosed).toBe('function');
  });
});
