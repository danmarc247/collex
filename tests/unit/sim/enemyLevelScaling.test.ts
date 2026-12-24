import { describe, expect, test } from 'vitest';
import {
  BOSS_LEVEL_DELTA,
  classifyRelativeThreat,
  computeLevelDeltaCombatModifiers,
  deoverlapNameplates,
  ENEMY_LEVEL_DELTA_MAX,
  ENEMY_LEVEL_DELTA_MIN,
  type EnemyLevelRole,
  type NameplateBox,
  rollEnemySpawnLevel,
  rollSpawnLevel,
  THREAT_BAND_HEX,
} from '../../../src/sim/enemies/enemyLevelScaling';

function boxesOverlap(a: NameplateBox, b: NameplateBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe('enemyLevelScaling', () => {
  test('exports expected delta bounds, boss delta, and threat palette', () => {
    expect(ENEMY_LEVEL_DELTA_MIN).toBe(-2);
    expect(ENEMY_LEVEL_DELTA_MAX).toBe(2);
    expect(BOSS_LEVEL_DELTA).toBe(3);
    expect(THREAT_BAND_HEX).toEqual({
      below: '#8C96A4',
      even: '#F5F5F7',
      elevated: '#FFB347',
      danger: '#FF2442',
    });
  });

  test('classifyRelativeThreat maps relative level delta to exact bands and hex colors', () => {
    expect(classifyRelativeThreat(8, 10)).toEqual({
      threatBand: 'below',
      threatHex: '#8C96A4',
      delta: -2,
    });
    expect(classifyRelativeThreat(9, 10)).toEqual({
      threatBand: 'below',
      threatHex: '#8C96A4',
      delta: -1,
    });
    expect(classifyRelativeThreat(10, 10)).toEqual({
      threatBand: 'even',
      threatHex: '#F5F5F7',
      delta: 0,
    });
    expect(classifyRelativeThreat(11, 10)).toEqual({
      threatBand: 'elevated',
      threatHex: '#FFB347',
      delta: 1,
    });
    expect(classifyRelativeThreat(12, 10)).toEqual({
      threatBand: 'danger',
      threatHex: '#FF2442',
      delta: 2,
    });
    expect(classifyRelativeThreat(13, 10)).toEqual({
      threatBand: 'danger',
      threatHex: '#FF2442',
      delta: 3,
    });
    expect(classifyRelativeThreat(15, 10)).toEqual({
      threatBand: 'danger',
      threatHex: '#FF2442',
      delta: 5,
    });
  });

  test('rollEnemySpawnLevel is strictly deterministic per (seed, zoneId, floorIndex, enemyId, role)', () => {
    const a = rollEnemySpawnLevel({
      seed: 42,
      zoneId: 'tenement',
      floorIndex: 3,
      enemyId: 109,
      characterLevel: 10,
      role: 'common',
    });
    const b = rollEnemySpawnLevel({
      seed: 42,
      zoneId: 'tenement',
      floorIndex: 3,
      enemyId: 109,
      characterLevel: 10,
      role: 'common',
    });
    expect(a).toEqual(b);

    // Varying coordinates produces varied outcomes across a sample of enemies.
    const seenLevels = new Set<number>();
    for (let id = 1; id <= 40; id++) {
      seenLevels.add(
        rollEnemySpawnLevel({
          seed: 42,
          zoneId: 'tenement',
          floorIndex: 3,
          enemyId: id,
          characterLevel: 10,
          role: 'common',
        }).level,
      );
    }
    expect(seenLevels.size).toBeGreaterThanOrEqual(3);
  });

  test('rollEnemySpawnLevel enforces role delta bands, boss +3, frozenAtSpawn, and clamps >= 1', () => {
    const expectedBounds: Record<EnemyLevelRole, readonly [number, number]> = {
      swarm: [-2, 1],
      common: [-2, 1],
      core: [-1, 1],
      heavy: [-1, 1],
      elite: [1, 2],
      boss: [3, 3],
    };

    for (const role of Object.keys(expectedBounds) as EnemyLevelRole[]) {
      const [minDelta, maxDelta] = expectedBounds[role];
      const observedDeltas = new Set<number>();

      for (let i = 0; i < 200; i++) {
        const input = {
          seed: 7 + (i % 5),
          zoneId: i % 2 === 0 ? 'foundry' : 2,
          floorIndex: 1 + (i % 4),
          enemyId: `enemy-${i}`,
          characterLevel: 10,
          role,
        };
        const res = rollEnemySpawnLevel(input);
        expect(rollSpawnLevel(input)).toBe(res.level);
        expect(res.frozenAtSpawn).toBe(true);
        expect(res.delta).toBeGreaterThanOrEqual(minDelta);
        expect(res.delta).toBeLessThanOrEqual(maxDelta);
        expect(res.level).toBe(10 + res.delta);
        observedDeltas.add(res.delta);
      }

      if (role === 'boss') {
        expect([...observedDeltas]).toEqual([3]);
      } else {
        expect(observedDeltas.size).toBeGreaterThan(1);
      }
    }

    // Boss strictly spawns at characterLevel + 3 even at level 1.
    const lowBoss = rollEnemySpawnLevel({
      seed: 99,
      zoneId: 'tenement',
      floorIndex: 1,
      enemyId: 'zone-boss',
      characterLevel: 1,
      role: 'boss',
    });
    expect(lowBoss.level).toBe(4);
    expect(lowBoss.delta).toBe(3);
    expect(lowBoss.frozenAtSpawn).toBe(true);
    expect(lowBoss.threatBand).toBe('danger');
    expect(lowBoss.threatHex).toBe('#FF2442');
    expect(lowBoss.xpMult).toBe(1.45);

    // Clamp at level 1 when characterLevel is 1.
    for (let i = 0; i < 50; i++) {
      const low = rollEnemySpawnLevel({
        seed: 99,
        zoneId: 'tenement',
        floorIndex: 1,
        enemyId: i,
        characterLevel: 1,
        role: 'swarm',
      });
      expect(low.level).toBeGreaterThanOrEqual(1);
      expect(low.level).toBeLessThanOrEqual(2);
      expect(low.delta).toBe(low.level - 1);
      expect(low.threatBand).toBe(classifyRelativeThreat(low.level, 1).threatBand);
    }
  });

  test('computeLevelDeltaCombatModifiers returns exact balance table values for d = -4..+4 and monotonic curves', () => {
    const expectedTable: readonly {
      delta: number;
      damageTakenMult: number;
      xpMult: number;
      threatBand: 'below' | 'even' | 'elevated' | 'danger';
      threatHex: string;
    }[] = [
      { delta: -4, damageTakenMult: 1.2, xpMult: 0.35, threatBand: 'below', threatHex: '#8C96A4' },
      { delta: -3, damageTakenMult: 1.2, xpMult: 0.55, threatBand: 'below', threatHex: '#8C96A4' },
      { delta: -2, damageTakenMult: 1.14, xpMult: 0.72, threatBand: 'below', threatHex: '#8C96A4' },
      { delta: -1, damageTakenMult: 1.07, xpMult: 0.86, threatBand: 'below', threatHex: '#8C96A4' },
      { delta: 0, damageTakenMult: 1.0, xpMult: 1.0, threatBand: 'even', threatHex: '#F5F5F7' },
      { delta: 1, damageTakenMult: 0.93, xpMult: 1.14, threatBand: 'elevated', threatHex: '#FFB347' },
      { delta: 2, damageTakenMult: 0.86, xpMult: 1.28, threatBand: 'danger', threatHex: '#FF2442' },
      { delta: 3, damageTakenMult: 0.8, xpMult: 1.45, threatBand: 'danger', threatHex: '#FF2442' },
      { delta: 4, damageTakenMult: 0.72, xpMult: 1.55, threatBand: 'danger', threatHex: '#FF2442' },
    ];

    const playerLevel = 10;
    const results = expectedTable.map((row) =>
      computeLevelDeltaCombatModifiers(playerLevel + row.delta, playerLevel),
    );

    expect(results).toEqual(expectedTable);

    // Floors and caps beyond -4..+4.
    expect(computeLevelDeltaCombatModifiers(4, 10)).toEqual({
      delta: -6,
      damageTakenMult: 1.2,
      xpMult: 0.35,
      threatBand: 'below',
      threatHex: '#8C96A4',
    });
    expect(computeLevelDeltaCombatModifiers(16, 10)).toEqual({
      delta: 6,
      damageTakenMult: 0.72,
      xpMult: 1.55,
      threatBand: 'danger',
      threatHex: '#FF2442',
    });

    // Monotonicity across -4..+4: damageTakenMult non-increasing (strictly decreasing from -3..+4), xpMult strictly increasing.
    for (let i = 1; i < results.length; i++) {
      const prev = results[i - 1];
      const cur = results[i];
      expect(prev).toBeDefined();
      expect(cur).toBeDefined();
      if (prev && cur) {
        expect(cur.damageTakenMult).toBeLessThanOrEqual(prev.damageTakenMult);
        if (cur.delta >= -2) {
          expect(cur.damageTakenMult).toBeLessThan(prev.damageTakenMult);
        }
        expect(cur.xpMult).toBeGreaterThan(prev.xpMult);
      }
    }
  });

  test('frozen spawnLevel stays fixed on mid-zone player level-up, shifting delta by -1', () => {
    const spawn = rollEnemySpawnLevel({
      seed: 42,
      zoneId: 'foundry',
      floorIndex: 3,
      enemyId: 'boss-01',
      characterLevel: 10,
      role: 'boss',
    });

    // Boss spawns at 13 and remains frozen at 13 even if player levels up to 11.
    expect(spawn.level).toBe(13);
    expect(spawn.frozenAtSpawn).toBe(true);

    const atSpawn = computeLevelDeltaCombatModifiers(spawn.level, 10);
    expect(atSpawn).toEqual({
      delta: 3,
      damageTakenMult: 0.8,
      xpMult: 1.45,
      threatBand: 'danger',
      threatHex: '#FF2442',
    });

    const afterLevelUp = computeLevelDeltaCombatModifiers(spawn.level, 11);
    expect(afterLevelUp.delta).toBe(atSpawn.delta - 1);
    expect(afterLevelUp.damageTakenMult).toBeGreaterThan(atSpawn.damageTakenMult);
    expect(afterLevelUp.xpMult).toBeLessThan(atSpawn.xpMult);
    expect(afterLevelUp).toEqual({
      delta: 2,
      damageTakenMult: 0.86,
      xpMult: 1.28,
      threatBand: 'danger',
      threatHex: '#FF2442',
    });
  });

  test('rollEnemySpawnLevel scales hpMult, damageMult, and xpMult monotonically with delta', () => {
    const byDelta = new Map<number, ReturnType<typeof rollEnemySpawnLevel>>();
    for (let i = 0; i < 250 && byDelta.size < 5; i++) {
      const role: EnemyLevelRole = i % 2 === 0 ? 'common' : 'elite';
      const res = rollEnemySpawnLevel({
        seed: 1337,
        zoneId: 'stacks',
        floorIndex: 2,
        enemyId: i,
        characterLevel: 12,
        role,
      });
      if (!byDelta.has(res.delta)) byDelta.set(res.delta, res);
    }

    const m2 = byDelta.get(-2);
    const m1 = byDelta.get(-1);
    const zero = byDelta.get(0);
    const p1 = byDelta.get(1);
    const p2 = byDelta.get(2);
    if (!m2 || !m1 || !zero || !p1 || !p2) {
      throw new Error('Expected all five deltas -2..+2 to be sampled');
    }

    expect(zero.hpMult).toBe(1);
    expect(zero.damageMult).toBe(1);
    expect(zero.xpMult).toBe(1);

    expect(m2.hpMult).toBeLessThan(m1.hpMult);
    expect(m1.hpMult).toBeLessThan(zero.hpMult);
    expect(zero.hpMult).toBeLessThan(p1.hpMult);
    expect(p1.hpMult).toBeLessThan(p2.hpMult);

    expect(m2.damageMult).toBeLessThan(m1.damageMult);
    expect(m1.damageMult).toBeLessThan(zero.damageMult);
    expect(zero.damageMult).toBeLessThan(p1.damageMult);
    expect(p1.damageMult).toBeLessThan(p2.damageMult);

    expect(m2.xpMult).toBeLessThan(m1.xpMult);
    expect(m1.xpMult).toBeLessThan(zero.xpMult);
    expect(zero.xpMult).toBeLessThan(p1.xpMult);
    expect(p1.xpMult).toBeLessThan(p2.xpMult);
  });

  test('deoverlapNameplates caps to maxVisible by priority and eliminates vertical overlap', () => {
    const input: NameplateBox[] = Array.from({ length: 18 }, (_, i) => ({
      id: i + 1,
      x: 400 + (i % 2) * 10,
      y: 300 + (i % 4) * 3,
      w: 80,
      h: 20,
      priority: i === 15 ? 999 : i * 5,
    }));
    const snapshot = input.map((b) => ({ ...b }));

    const result = deoverlapNameplates(input, 12);

    // Input must remain unmutated.
    expect(input).toEqual(snapshot);

    // Exactly 12 highest-priority items retained, highest priority first.
    expect(result).toHaveLength(12);
    expect(result[0]?.id).toBe(16);
    expect(result[0]?.priority).toBe(999);
    for (let i = 1; i < result.length; i++) {
      const cur = result[i];
      const prev = result[i - 1];
      expect(cur).toBeDefined();
      expect(prev).toBeDefined();
      if (cur && prev) {
        expect(cur.priority).toBeLessThanOrEqual(prev.priority);
      }
    }

    // Zero pairwise AABB overlaps in output.
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const a = result[i];
        const b = result[j];
        if (a && b) {
          expect(boxesOverlap(a, b)).toBe(false);
        }
      }
    }
  });

  test('deoverlapNameplates leaves horizontally separate boxes untouched and handles empty/zero caps', () => {
    expect(deoverlapNameplates([])).toEqual([]);
    expect(deoverlapNameplates([{ id: 1, x: 10, y: 20, w: 50, h: 16, priority: 1 }], 0)).toEqual([]);

    const separate: NameplateBox[] = [
      { id: 1, x: 100, y: 200, w: 60, h: 18, priority: 10 },
      { id: 2, x: 200, y: 200, w: 60, h: 18, priority: 5 },
    ];
    expect(deoverlapNameplates(separate)).toEqual(separate);
  });
});
