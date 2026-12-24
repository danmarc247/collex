/** Zone boss attacks outside Sector II hit exactly the area they draw (Collex-kckn). */
import { describe, expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import {
  type BossAttackInstance,
  type BossPatternId,
  getActiveLiveBossTelegraphs,
  getLiveBossState,
  isPointInBossAttack,
  registerLiveBoss,
  SECTOR1_ZONE_BOSS_IDS,
  SECTOR1_ZONE_BOSS_SPECS,
} from '../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { must } from '../../../src/sim/systems/internal';
import { Body, Enemy, Health, Player, Position } from '../../../src/sim/world/traits';
import { actions, placePlayer, player, refSim, spawn } from './helpers';

const PATTERNS: readonly BossPatternId[] = [
  'cleave_sweep',
  'halo_charge',
  'piercing_lance',
  'ground_fissure',
];
const BOSS = { x: 12, z: 9 };

/** Points of the arena, nearest to the boss first, that are clearly inside or clearly outside the drawn area. */
function pickSpot(attack: BossAttackInstance, radius: number, inside: boolean): { x: number; z: number } {
  for (let d = 2.5; d < 9; d += 0.5)
    for (let a = 0; a < 48; a++) {
      const x = BOSS.x + Math.sin((a / 48) * Math.PI * 2) * d;
      const z = BOSS.z + Math.cos((a / 48) * Math.PI * 2) * d;
      if (x < 4 || z < 4 || x > 20 || z > 20) continue;
      if (inside ? isPointInBossAttack(attack, x, z, 0) : !isPointInBossAttack(attack, x, z, radius + 0.4))
        return { x, z };
    }
  throw new Error(`no ${inside ? 'inside' : 'outside'} spot for ${attack.pattern}`);
}

/** Runs a boss until `pattern` goes active with the player held inside or outside; returns health lost per step. */
function strike(zoneId: string | undefined, pattern: BossPatternId, inside: boolean) {
  const sim = refSim(11);
  placePlayer(sim, 12, 16);
  const boss = spawn(sim, 'understudy', BOSS.x, BOSS.z, { awake: true, level: 1 });
  registerLiveBoss(sim, boss, zoneId ? { zoneId, seed: 11 } : { seed: 11 });
  const pe = player(sim);
  const radius = must(pe.get(Body)).radius;
  const events: { action: string; archetype?: string }[] = [];
  let drawn: BossAttackInstance | null = null;
  for (let i = 0; i < 6000; i++) {
    // only the choreographed attacks count here: no body sweeps, no movement, no phase change
    const E = must(boss.get(Enemy));
    boss.set(Enemy, { ...E, attackCooldown: 999, state: 'chase' });
    boss.set(Position, { ...BOSS });
    const bh = must(boss.get(Health));
    boss.set(Health, { ...bh, hp: bh.max });
    const h = must(pe.get(Health));
    pe.set(Health, { ...h, hp: h.max });
    pe.set(Player, { ...must(pe.get(Player)), iframes: 0 });
    const shown = getActiveLiveBossTelegraphs(sim.world)[0]?.attack;
    if (shown?.pattern === pattern && getLiveBossState(sim.world, boss)?.sequencer.status === 'windup') {
      drawn = shown;
      const spot = pickSpot(shown, radius, inside);
      placePlayer(sim, spot.x, spot.z);
    } else if (!drawn) placePlayer(sim, 12, 16);
    step(sim, actions());
    for (const ev of sim.events) if (ev.type === 'boss') events.push(ev);
    const st = must(getLiveBossState(sim.world, boss));
    if (drawn && st.sequencer.status === 'active') {
      const hitArea = st.sequencer.currentAttack;
      // the queue is drained by the enemy step that follows, so the hit lands one fixed step later
      const lost: number[] = [];
      for (let k = 0; k < Math.min(4, drawn.activeTicks); k++) {
        const before = must(pe.get(Health)).hp;
        pe.set(Player, { ...must(pe.get(Player)), iframes: 0 });
        step(sim, actions());
        lost.push(Math.max(0, before - must(pe.get(Health)).hp));
      }
      return { lost, drawn, hitArea, events };
    }
  }
  throw new Error(`${pattern} never went active in ${zoneId}`);
}

/** Phase 1 pools: every pattern is in at least one of the three zones. */
const zoneWith = (p: BossPatternId) =>
  must(SECTOR1_ZONE_BOSS_IDS.find((z) => SECTOR1_ZONE_BOSS_SPECS[z].phasePatterns[1].includes(p)));

describe('Zone boss telegraphs outside Sector II', () => {
  for (const pattern of PATTERNS) {
    test(`${pattern}: hits inside the drawn area when it goes active, once`, () => {
      const r = strike(zoneWith(pattern), pattern, true);
      expect(r.hitArea).toEqual(r.drawn);
      expect(r.lost[0]).toBeGreaterThan(0);
      expect(r.lost.slice(1).every((n) => n === 0)).toBe(true);
    });

    test(`${pattern}: misses outside the drawn area`, () => {
      expect(strike(zoneWith(pattern), pattern, false).lost.every((n) => n === 0)).toBe(true);
    });
  }

  test('A boss without its own choreography data (Sector III today) hits too', () => {
    expect(strike(undefined, 'cleave_sweep', true).lost[0]).toBeGreaterThan(0);
    expect(strike('bloom_gallery', 'piercing_lance', true).lost[0]).toBeGreaterThan(0);
  });

  test('Each Sector I boss sends its own sound id with telegraph and attack', () => {
    for (const zone of SECTOR1_ZONE_BOSS_IDS) {
      const spec = SECTOR1_ZONE_BOSS_SPECS[zone];
      const { events } = strike(zone, must(spec.phasePatterns[1][0]), false);
      expect(new Set(events.map((e) => e.action))).toEqual(new Set(['telegraph', 'attack']));
      expect(new Set(events.map((e) => e.archetype))).toEqual(new Set([spec.soundId]));
    }
    expect(new Set(SECTOR1_ZONE_BOSS_IDS.map((z) => SECTOR1_ZONE_BOSS_SPECS[z].soundId)).size).toBe(3);
  });

  test('A phase change never swaps the shown attack for one that was not drawn', () => {
    const sim = refSim(11);
    placePlayer(sim, 12, 16);
    const boss = spawn(sim, 'understudy', BOSS.x, BOSS.z, { awake: true });
    registerLiveBoss(sim, boss, { zoneId: 'cyanotype_vault', seed: 11 });
    let shown: BossAttackInstance | undefined;
    let checked = 0;
    for (let i = 0; i < 3000; i++) {
      const pe = player(sim);
      pe.set(Health, { ...must(pe.get(Health)), hp: must(pe.get(Health)).max });
      step(sim, actions());
      const st = getLiveBossState(sim.world, boss);
      if (!st) break;
      if (st.sequencer.status === 'windup') {
        shown = st.activeAttackTelegraph?.attack;
        const h = must(boss.get(Health));
        if (st.phase === 1 && st.sequencer.statusTick === 5)
          damageEnemy(sim, boss, h.max * 0.4, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      } else if (st.sequencer.status === 'active' && st.sequencer.statusTick === 0 && st.invulnTicks === 0) {
        expect(st.activeAttackTelegraph?.attack).toEqual(shown);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(2);
  });
});
