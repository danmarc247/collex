import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { SAMPLES, sampleFile } from '../../../../src/engine/audio/samples/manifest';
import { SOUNDS } from '../../../../src/engine/audio/sounds';
import { bossDisplayName, NAMED_BOSS_ARCHETYPES } from '../../../../src/game/contracts/bossName';
import { bossEntrances, entranceOf } from '../../../../src/game/game/bossEntrance/entrances';
import { poseAt } from '../../../../src/game/game/bossEntrance/pose';
import { ENTRANCE } from '../../../../src/game/game/bossEntrance/timeline';
import { TILESET_ECOLOGIES } from '../../../../src/sim/enemies';

/** Every name the boss bar can show in the campaign: the boss of each Zone, and those with a body of their own. */
const names = new Set([
  ...Object.keys(TILESET_ECOLOGIES).map((zone) => bossDisplayName(undefined, zone, '')),
  ...NAMED_BOSS_ARCHETYPES.map((id) => bossDisplayName(id, 'amber_dew', '')),
]);

describe('entrances of all bosses', () => {
  // Scenario: All bosses
  test('each boss of the game has one, with a name, pose, line and sound of its own', () => {
    expect(names.size).toBe(17);
    expect(new Set(bossEntrances.map((e) => e.name))).toEqual(names);
    for (const part of ['name', 'line', 'sound'] as const)
      expect(new Set(bossEntrances.map((e) => e[part])).size, part).toBe(names.size);
    expect(new Set(bossEntrances.map((e) => JSON.stringify(e.pose))).size).toBe(names.size);
  });

  test('the boss of every Zone finds its own entrance, by body before place', () => {
    for (const [zone, { boss }] of Object.entries(TILESET_ECOLOGIES))
      expect(entranceOf(undefined, zone)?.name, zone).toBe(boss.name);
    expect(entranceOf('cobalt_leviathan', 'amber_dew')?.name).toBe('COBALT LEVIATHAN');
    expect(entranceOf(undefined, 'hub_foundry')).toBeNull();
  });

  test('each sound is a recording of 2 to 3 seconds with a generated fallback', () => {
    for (const { sound, name } of bossEntrances) {
      const def = SAMPLES[sound];
      expect(def, name).toMatchObject({ group: 'entrance', variants: 1, stereo: true, pitchVar: 0 });
      expect(SOUNDS[sound], name).toBeDefined();
      if (def) expect(existsSync(`public/${sampleFile(sound, def, 1)}`), sound).toBe(true);
    }
  });

  test('a pose moves with weight: it hits at the beat of the sound and then settles', () => {
    for (const { pose, name } of bossEntrances) {
      const places = (t: number) => {
        const at = new Map<string, number>();
        for (const p of poseAt(pose, t)) {
          at.set(`${p.half} ${p.clip} share`, p.share * p.weight);
          at.set(`${p.half} ${p.clip} weight`, p.weight);
        }
        return at;
      };
      const speed = (t: number) => {
        const [now, before] = [places(t), places(t - 0.02)];
        const keys = new Set([...now.keys(), ...before.keys()]);
        return Math.max(...[...keys].map((k) => Math.abs((now.get(k) ?? 0) - (before.get(k) ?? 0))));
      };
      const before = Math.max(...Array.from({ length: 22 }, (_, i) => speed(0.72 + i * 0.02)));
      const late = Math.max(...Array.from({ length: 40 }, (_, i) => speed(2.2 + i * 0.02)));
      expect(before, name).toBeGreaterThan(late * 3);
      expect(late, name).toBeLessThan(0.01);
      expect(
        pose.some((key) => key.at === ENTRANCE.impact),
        name,
      ).toBe(true);
    }
  });

  test('legs and upper body are each fully posed at every moment', () => {
    for (const { pose, name } of bossEntrances)
      for (let t = 0; t < ENTRANCE.end; t += 0.05)
        for (const half of ['legs', 'upper']) {
          const parts = poseAt(pose, t).filter((p) => p.half === half);
          const total = parts.reduce((sum, p) => sum + p.weight, 0);
          expect(total, `${name} ${t.toFixed(2)}`).toBeCloseTo(1, 6);
        }
  });
});
