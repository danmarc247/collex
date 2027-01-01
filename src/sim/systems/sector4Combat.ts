import {
  evaluateAct4CryoShieldBlock,
  isAct4BleachPulseActive,
  resolveAct4VellumPhantomAmbush,
} from '../enemies';
import { Clock, Facing, Position } from '../world/traits';
import { registerCombatHooks } from './combatHooks';
import { emit, must } from './internal';
import { CLOAK, readSector4Behaviours, SECTOR4_BEHAVIOUR } from './sector4Mechanics';
import { applyAffixAilment, reflectPlayerAilments, toMath } from './sectorBehaviourKit';

// --- Hooks into the shared combat code ----------------------------------------------------------------

registerCombatHooks({
  identity: (sim, e) => readSector4Behaviours(sim)?.enemies.get(e),

  enemyImmune(sim, e, ailments) {
    const st = readSector4Behaviours(sim)?.enemies.get(e);
    if (!st) return false;
    if (st.immuneSteps > 0) return true;
    if (!isAct4BleachPulseActive(st.affix, must(sim.world.get(Clock)).tick)) return false;
    if (st.affix?.reflectsStatusBuildup)
      reflectPlayerAilments(sim, ailments, st.affix.statusReflectRatio, st.affix.id, e);
    return true;
  },

  absorbEnemyDamage(sim, e, amount, dir) {
    const st = readSector4Behaviours(sim)?.enemies.get(e);
    if (!st || amount <= 0) return 0;
    let absorbed = amount * (st.affix?.damageReductionPct ?? 0);
    const fromAffix = Math.min(st.affixShield, amount - absorbed);
    st.affixShield -= fromAffix;
    absorbed += fromAffix;
    const left = amount - absorbed;
    if (st.archetype === 'cryo_lock_warden' && (dir.x !== 0 || dir.z !== 0)) {
      const res = evaluateAct4CryoShieldBlock({
        wardenFacingRad: toMath(e.get(Facing)?.angle ?? 0),
        shieldActive: st.shield > 0,
        shieldHp: st.shield,
        incomingTravelAngleRad: Math.atan2(dir.z, dir.x),
        incomingDamage: left,
      });
      st.shield = res.nextShieldHp;
      absorbed += left - res.hpDamage;
    } else if (st.archetype === 'monochrome_auditor') {
      const taken = Math.min(st.shield, left);
      st.shield -= taken;
      absorbed += taken;
    }
    return absorbed;
  },

  playerMoveMult(sim) {
    const s = readSector4Behaviours(sim);
    if (!s) return 1;
    if (s.frozenSteps > 0) return 1 - SECTOR4_BEHAVIOUR.frozenSlow;
    return 1 - SECTOR4_BEHAVIOUR.chillMaxSlow * (s.chill / 100);
  },

  playerDamageMult(sim, source) {
    const s = readSector4Behaviours(sim);
    if (!s) return 1;
    let mult = s.vulnerabilitySteps > 0 ? 1 + CLOAK.vulnerabilityDebuffPct : 1;
    const st = source ? s.enemies.get(source) : undefined;
    const pp = sim.player?.get(Position);
    if (!st || !pp) return mult;
    if (st.cloaked) {
      const ambush = resolveAct4VellumPhantomAmbush({
        cloaked: true,
        distanceToTarget: Math.hypot(pp.x - st.x, pp.z - st.z),
        baseDamage: 1000,
      });
      if (ambush.ambushed) {
        mult *= ambush.burstDamage / 1000;
        st.cloaked = false;
        st.cloakSteps = CLOAK.cloakCooldownSteps;
        s.vulnerabilitySteps = ambush.vulnerabilityDurationSteps;
        emit(sim, { type: 'enemy_ability', archetype: 'vellum_phantom', action: 'ambush', x: st.x, z: st.z });
      }
    }
    applyAffixAilment(sim, st.affix, source);
    return mult;
  },

  projectileContact(sim, target, c) {
    const st = readSector4Behaviours(sim)?.enemies.get(target);
    const half = st?.affix?.deflectArcRad ?? 0;
    if (half <= 0) return false;
    const facing = toMath(target.get(Facing)?.angle ?? 0);
    const from = Math.atan2(-c.vel.z, -c.vel.x);
    const delta = Math.atan2(Math.sin(from - facing), Math.cos(from - facing));
    if (Math.abs(delta) > half) return false;
    const speed = Math.hypot(c.vel.x, c.vel.z);
    c.vel.x = Math.cos(facing - delta) * speed;
    c.vel.z = Math.sin(facing - delta) * speed;
    return true;
  },
});
