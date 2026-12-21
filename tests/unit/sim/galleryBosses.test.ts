/** Gallery bosses are their own, not the Sector I boss (Collex-el8h). */
import { describe, expect, test } from 'vitest';
import { SECTOR3_ZONE_BOSS_PROFILES, SECTOR3_ZONE_IDS } from '../../../src/sim/enemies/sector3Roster';
import { step } from '../../../src/sim/step';
import { getActiveLiveBossTelegraphs, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { Health } from '../../../src/sim/traits';
import { actions, invulnerable, must, refSim, spawn } from './helpers';

describe('gallery bosses', () => {
  test.each(SECTOR3_ZONE_IDS)('the boss of %s has its own name, shockwave, attacks and sounds', (zoneId) => {
    const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
    const sim = refSim(5);
    const boss = spawn(sim, 'understudy', 12, 9, { awake: true });
    const state = registerLiveBoss(sim, boss, { zoneId, seed: 5 });
    expect(state).toMatchObject({
      sector: 3,
      sector3ZoneId: zoneId,
      bossArchetype: 'chrome_dreadnought',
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
    for (const pattern of seen) expect(profile.phases[1].patterns).toContain(pattern);

    const h = must(boss.get(Health));
    boss.set(Health, { ...h, hp: h.max * 0.67 });
    damageEnemy(sim, boss, h.max * 0.1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    drain();
    expect(state.lastPhaseShiftKnockback).toMatchObject({ zoneId, bossName: profile.bossName });
    expect(state.activePhaseShiftRing).toMatchObject({ ringAccentHex: profile.ringAccentHex });
    expect([...ids]).toEqual(['chrome_dreadnought/chrome_dreadnought']);
  });
});
