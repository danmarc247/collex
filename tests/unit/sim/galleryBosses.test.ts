/** The bosses of Sectors III to V are their own, not the Sector I boss (Collex-el8h). */
import { describe, expect, test } from 'vitest';
import { LATE_BOSS_ZONE_IDS, LATE_ZONE_BOSS_PROFILES } from '../../../src/sim/enemies/lateZoneBosses';
import { step } from '../../../src/sim/step';
import { getActiveLiveBossTelegraphs, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { Health } from '../../../src/sim/world/traits';
import { actions, invulnerable, must, refSim, spawn } from './helpers';

describe('late zone bosses', () => {
  test.each(LATE_BOSS_ZONE_IDS)(
    'the boss of %s has its own name, phase rules, attacks and sounds',
    (zoneId) => {
      const profile = LATE_ZONE_BOSS_PROFILES[zoneId];
      const sim = refSim(5);
      const boss = spawn(sim, 'understudy', 12, 9, { awake: true });
      const state = registerLiveBoss(sim, boss, { zoneId, seed: 5 });
      expect(state).toMatchObject({
        sector: profile.sector,
        lateZoneId: zoneId,
        bossArchetype: profile.archetype,
        bossName: profile.bossName,
        shockwaveRadiusMeters: profile.shockwaveRadiusMeters,
        ringAccentHex: profile.ringAccentHex,
      });
      const seen = new Set<string>();
      const ids = new Set<string>();
      const drain = () => {
        for (const ev of sim.events)
          if (ev.type === 'boss' || ev.type === 'phase') ids.add(`${ev.kind}/${ev.archetype}`);
      };
      for (let i = 0; i < 1500; i++) {
        invulnerable(sim, 10);
        step(sim, actions());
        drain();
        const shown = getActiveLiveBossTelegraphs(sim.world)[0];
        if (shown) seen.add(shown.attack.pattern);
      }
      expect(seen.size).toBeGreaterThan(0);
      for (const pattern of seen) expect(profile.phasePatterns[1]).toContain(pattern);

      const h = must(boss.get(Health));
      boss.set(Health, { ...h, hp: h.max * 0.67 });
      damageEnemy(sim, boss, h.max * 0.1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      drain();
      if (profile.sector !== 5) {
        expect(state.lastPhaseShiftKnockback).toBeNull();
        expect(state.activePhaseShiftRing).toBeNull();
      } else {
        expect(state.lastPhaseShiftKnockback).toMatchObject({ zoneId, bossName: profile.bossName });
        expect(state.activePhaseShiftRing).toMatchObject({ ringAccentHex: profile.ringAccentHex });
      }
      expect([...ids]).toEqual([`${profile.archetype}/${profile.soundId}`]);
    },
  );

  test('no two of them share a name', () => {
    const names = LATE_BOSS_ZONE_IDS.map((id) => LATE_ZONE_BOSS_PROFILES[id].bossName);
    expect(new Set(names).size).toBe(names.length);
  });
});
