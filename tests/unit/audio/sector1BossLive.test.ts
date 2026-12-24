import { describe, expect, test } from 'vitest';
import { SECTOR1_ZONE_BOSS_SOUND_IDS } from '../../../src/engine/audio/sector1BossSounds';
import { type AudioRoutingEvent, resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { createSim } from '../../../src/sim/create';
import {
  damageEnemy,
  hurtPlayer,
  killEnemy,
  spawnZoneBossAheadOfPlayer,
} from '../../../src/sim/systems/combat';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Health, Position } from '../../../src/sim/world/traits';

const ZONES = [
  { zone: 'corroded_noir', sound: 'rorschach_auditor' },
  { zone: 'subdeck_media', sound: 'deck05_sovereign' },
  { zone: 'cyanotype_vault', sound: 'prussian_architect' },
] as const;

describe('Sector I zone bosses in a live fight', () => {
  test('the table covers every Sector I boss sound set', () => {
    expect(ZONES.map((z) => z.sound).sort()).toEqual([...SECTOR1_ZONE_BOSS_SOUND_IDS].sort());
  });

  test.each(ZONES)('the boss of $zone plays the $sound set', ({ zone, sound }) => {
    const sim = createSim({ seed: 11, scene: 'tenement', depth: 1 }) as unknown as SimInternal;
    const { entity: boss } = spawnZoneBossAheadOfPlayer(sim, zone, { seed: 11 });
    const health = boss.get(Health);
    const pos = boss.get(Position);
    if (!health || !pos) throw new Error('the boss has no health or position');

    const heard = (act: () => void): (string | undefined)[] => {
      sim.events.length = 0;
      act();
      return sim.events.map((e) => resolveSound(e as unknown as AudioRoutingEvent) ?? undefined);
    };
    const hit = { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: false };

    expect(heard(() => hurtPlayer(sim, 8, pos.x, pos.z, 0, boss))).toContain(`attack_${sound}`);
    expect(heard(() => damageEnemy(sim, boss, Math.ceil(health.max * 0.42), hit))).toContain(
      `phase_${sound}`,
    );
    expect(heard(() => killEnemy(sim, boss, false))).toContain(`death_${sound}`);
    for (const cue of ['attack', 'phase', 'death']) expect(SOUNDS[`${cue}_${sound}`]).toBeDefined();
  });
});
