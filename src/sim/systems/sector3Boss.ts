import type { Entity } from 'koota';
import {
  ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  ACT3_CAPSTONE_ATTACK_SPECS,
  ACT3_CAPSTONE_BOSS_SPEC,
  ACT3_ZONE_BOSS_IDS,
  ACT3_ZONE_BOSS_SPECS,
  type Act3ZoneBossId,
  createAct3BeamSplitState,
  evaluateAct3ZoneBossRefractionTransition,
  resolveAct3BossPhase,
  stepAct3BeamSplitState,
} from '../enemies/act3GalleryRoster';
import { hexToWorld } from '../hex';
import { cellAt } from '../nav';
import { Body, Enemy, Position } from '../traits';
import type { GalleryZoneId } from '../zones/galleryArena';
import { enemyDamage, hurtPlayer, spawnEnemy } from './combat';
import { emit, must, run, type SimInternal } from './internal';
import type { Sector3Behaviours, Sector3EnemyState } from './sector3State';
export const BEAM = ACT3_CAPSTONE_ATTACK_SPECS.chrome_beam_split;

export const SECTOR3_BEHAVIOUR = {
  beamTelegraphSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  /** Warning before an Ultraviolet Flare elite's body detonates. */
  flareFuseSteps: 45,
  /** A summoned sentinel is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

const ZONE_BOSS: Record<GalleryZoneId, Act3ZoneBossId> = Object.fromEntries(
  ACT3_ZONE_BOSS_IDS.map((id) => [ACT3_ZONE_BOSS_SPECS[id].tilesetId, id]),
) as Record<GalleryZoneId, Act3ZoneBossId>;

// --- Bosses ----------------------------------------------------------------------------------

export function stepBoss(
  sim: SimInternal,
  s: Sector3Behaviours,
  e: Entity,
  st: Sector3EnemyState,
  h: { hp: number; max: number },
): void {
  const bossId = ZONE_BOSS[s.zoneId];
  const t = evaluateAct3ZoneBossRefractionTransition(bossId, st.lastHp, h.hp, h.max);
  if (t.transitioned) {
    st.immuneSteps = t.invulnerabilitySteps;
    st.beam = null;
    st.beamCooldown = BEAM.cooldownSteps;
    summonSentinels(sim, e, st, t.summonCount);
    emit(sim, {
      type: 'boss',
      action: 'phase',
      kind: bossId,
      invulnTicks: t.invulnerabilitySteps,
      x: st.x,
      z: st.z,
    });
  }
  if (ACT3_ZONE_BOSS_SPECS[bossId].patterns.includes('chrome_beam_split')) stepBeam(sim, e, st, h);
}

function summonSentinels(sim: SimInternal, boss: Entity, st: Sector3EnemyState, count: number): void {
  const pack = must(boss.get(Enemy)).pack;
  const at = { x: 0, z: 0 };
  let left = count;
  const home = cellAt(sim.nav, st.x, st.z);
  const col = home % sim.nav.w;
  const row = Math.floor(home / sim.nav.w);
  // Rings around the boss, so a wall on one side cannot swallow a sentinel.
  for (let ring = 3; ring <= 8 && left > 0; ring++) {
    for (let i = 0; i < 6 && left > 0; i++) {
      const a = (i * Math.PI) / 3 + ring;
      const c = col + Math.round(Math.cos(a) * ring);
      const r = row + Math.round(Math.sin(a) * ring);
      if (c < 0 || r < 0 || c >= sim.nav.w || r >= sim.nav.h) continue;
      if (sim.nav.walk[r * sim.nav.w + c] !== 1) continue;
      hexToWorld(c, r, at);
      spawnEnemy(sim, 'heretic', at.x, at.z, {
        pack,
        elite: false,
        level: Math.max(1, st.level - SECTOR3_BEHAVIOUR.summonLevelDelta),
        awake: true,
        angle: Math.atan2(st.x - at.x, st.z - at.z) + Math.PI,
      });
      left--;
    }
  }
}

function stepBeam(sim: SimInternal, e: Entity, st: Sector3EnemyState, h: { hp: number; max: number }): void {
  const pp = sim.player?.get(Position);
  if (!pp || run(sim.world).flow === 'dead') {
    st.beam = null;
    return;
  }
  if (!st.beam) {
    if (st.beamCooldown > 0) st.beamCooldown--;
    if (st.beamCooldown > 0 || st.immuneSteps > 0) return;
    if (Math.hypot(pp.x - st.x, pp.z - st.z) > BEAM.rangeMeters) return;
    const phase = resolveAct3BossPhase(h.hp, h.max);
    st.beam = createAct3BeamSplitState({
      phase,
      originX: st.x,
      originY: st.z,
      focusX: pp.x,
      focusY: pp.z,
    });
    const angle = Math.atan2(pp.x - st.x, pp.z - st.z);
    const reach = Math.hypot(pp.x - st.x, pp.z - st.z);
    // One warning strip per beam, from its emitter through the point where the three meet.
    for (const slot of [-1, 0, 1]) {
      const x = st.x + Math.cos(angle) * slot * st.beam.emitterSpanMeters;
      const z = st.z - Math.sin(angle) * slot * st.beam.emitterSpanMeters;
      emit(sim, {
        type: 'telegraph',
        entity: e as number,
        kind: 'understudy',
        x,
        z,
        angle: reach > 1e-6 ? Math.atan2(pp.x - x, pp.z - z) : angle,
        arc: BEAM.widthMeters / BEAM.rangeMeters,
        range: BEAM.rangeMeters,
        steps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
      });
    }
    return;
  }
  const radius = sim.player?.get(Body)?.radius ?? 0.4;
  const res = stepAct3BeamSplitState(st.beam, [{ id: 'player', x: pp.x, y: pp.z, radius }]);
  if (res.firedThisStep && res.hits.length > 0) {
    // The roster's absolute numbers are for its own sandbox; here the boss's live damage counts.
    const mult = BEAM.damageMult * ACT3_CAPSTONE_BOSS_SPEC.phases[st.beam.phase].damageMultiplier;
    hurtPlayer(sim, enemyDamage(st.kind, st.level, false) * mult, st.x, st.z, BEAM.knockbackMeters, e);
  }
  st.beam = res.state;
  if (st.beam.stage === 'complete') {
    st.beam = null;
    st.beamCooldown = BEAM.cooldownSteps;
  }
}
