/** What the floor hazards do to the player, the enemies and the props of the running level. */
import { type Entity, getStore } from 'koota';
import { entityIndex } from '../core';
import { round4 } from '../math/rounding';
import { Q_ENEMY_POS } from '../world/queries';
import type { Sim } from '../world/sim';
import { Body, Health, Player, Position } from '../world/traits';
import { evaluateSlagVentExposure } from './act2FoundryHazards';
import { ailmentIncomingDamageMult, applyAilmentBuildup } from './ailments';
import { moveCircle } from './collide';
import { damageEnemy, hurtPlayer } from './combat';
import {
  ensureWorldFloorHazardsState,
  levelHasFloorHazards,
  resolveLevelTilesetId,
} from './floorHazardState';
import { hazardHit } from './hazardTicks';
import { emit, must, run, type SimInternal } from './internal';
import { damageProp, propsInArc } from './props';
import {
  addTrapUnit,
  HAZARD_TUNING,
  stepTrapsAndDestructibles,
  type TrapSimState,
  type TrapUnit,
} from './trapsAndDestructibles';
import { isFoundryGround } from './zones/foundryGround';

function findHazardSourceOrigin(
  state: TrapSimState,
  sourceType: 'slag' | 'vent' | 'arc' | 'projectile',
  sourceId: string,
  fallbackX: number,
  fallbackZ: number,
): { x: number; z: number } {
  if (sourceType === 'vent') {
    const v = state.pressureVents.find((item) => item.id === sourceId);
    if (v) return { x: v.x, z: v.z };
  } else if (sourceType === 'arc') {
    const p = state.arcPylons.find((item) => item.id === sourceId);
    if (p) return { x: (p.ax + p.bx) * 0.5, z: (p.az + p.bz) * 0.5 };
  } else if (sourceType === 'slag') {
    const c = state.slagCanisters.find((item) => item.id === sourceId);
    if (c) return { x: c.x, z: c.z };
  }
  return { x: fallbackX, z: fallbackZ };
}

/** A canister blows up: the enemies and breakable things around it take the damage, the player elsewhere. */
function blast(sim: SimInternal, at: { x: number; z: number; radius: number; damage: number }): void {
  const { x, z, radius, damage } = at;
  emit(sim, { type: 'explosion', x, z, radius, contained: true });
  const list = sim.world.query(Q_ENEMY_POS);
  if (list.length > 0) {
    const posStore = getStore(sim.world, Position);
    const hits: Array<{ entity: Entity; dx: number; dz: number; d: number }> = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i] as Entity;
      const row = entityIndex(e as number);
      const dx = (posStore.x[row] as number) - x;
      if (Math.abs(dx) > radius) continue;
      const dz = (posStore.z[row] as number) - z;
      if (Math.abs(dz) > radius) continue;
      const d = Math.hypot(dx, dz);
      if (d > radius) continue;
      hits.push({ entity: e, dx, dz, d });
    }
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i] as { entity: Entity; dx: number; dz: number; d: number };
      const len = hit.d || 1;
      damageEnemy(sim, hit.entity, damage, {
        environment: true,
        dirX: hit.dx / len,
        dirZ: hit.dz / len,
        knockback: 1.5,
        stagger: 60,
      });
    }
  }
  for (const e of propsInArc(sim, x, z, 0, Math.PI * 2, radius)) damageProp(sim, e, damage);
}

/**
 * Steps per-world deterministic floor hazards for Sector 2+ combat zones.
 * Zero-allocation no-op when `r.flow !== 'playing'` or `!levelHasFloorHazards(...)`.
 */
export function stepFloorHazards(sim: Sim, _dt?: number, tilesetIdOverride?: string | null): void {
  const s = sim as SimInternal;
  const r = run(s.world);
  if (r.flow !== 'playing') return;

  const tilesetId = tilesetIdOverride ?? resolveLevelTilesetId(r.scene, s.level) ?? '';
  if (!levelHasFloorHazards(s.level, r.scene, tilesetId)) return;

  const state = ensureWorldFloorHazardsState(s, r.scene, tilesetId);
  // Canisters and pipes that were struck since the last hazard step.
  const struck = state.events.length > 0 ? state.events.splice(0) : null;
  const pe = s.player;
  let playerUnit: TrapUnit | undefined;

  if (pe) {
    const pos = must(pe.get(Position));
    const h = must(pe.get(Health));
    const P = must(pe.get(Player));
    const body = must(pe.get(Body));
    const alive = P.state !== 'dead' && h.hp > 0;

    playerUnit = state.units.find((u) => u.id === 'player');
    if (!playerUnit) {
      playerUnit = addTrapUnit(state, {
        id: 'player',
        kind: 'player',
        x: pos.x,
        z: pos.z,
        radius: body.radius,
        hp: h.hp,
        maxHp: h.max,
      });
      playerUnit.alive = alive;
    } else {
      playerUnit.x = pos.x;
      playerUnit.z = pos.z;
      playerUnit.radius = body.radius;
      playerUnit.hp = h.hp;
      playerUnit.maxHp = h.max;
      playerUnit.alive = alive;
    }
  }

  let prevBurn = struck === null && playerUnit ? playerUnit.burnBuildup : 0;
  let prevShock = struck === null && playerUnit ? playerUnit.shockBuildup : 0;

  const stepEvents = stepTrapsAndDestructibles(state);
  if (struck === null && stepEvents.length === 0) return;
  let events: typeof stepEvents;
  if (struck === null) {
    events = stepEvents.splice(0);
  } else if (stepEvents.length === 0) {
    events = struck;
  } else {
    struck.push(...stepEvents);
    state.events.length = 0;
    events = struck;
  }
  for (const ev of events) {
    if (ev.type === 'slagDetonated') blast(s, ev);
    else if (ev.type === 'coolantRuptured') emit(s, { type: 'foam', x: ev.x, z: ev.z });
  }
  if (!pe || !playerUnit || events.length === 0) return;

  const isFoundryScene =
    (r.scene === 'foundry' || s.level.theme === 'foundry') && isFoundryGround('foundry', s.level.tilesetId);
  const act2Hazards = isFoundryScene ? s.act2Hazards : undefined;
  const act2DamagedThisStep = act2Hazards !== undefined && act2Hazards.lastDamageTaken > 0;
  const act2BurnActive =
    act2Hazards !== undefined &&
    (act2Hazards.lastBurnBuildup > 0 ||
      act2Hazards.overheated ||
      act2Hazards.activePoolKinds.includes('molten_sodium'));
  let inAct2EruptingVent = false;
  if (act2Hazards && act2Hazards.vents.length > 0) {
    const pos = must(pe.get(Position));
    for (const vent of act2Hazards.vents) {
      if (vent.phase === 'erupting' && evaluateSlagVentExposure(vent, pos.x, pos.z).inZone) {
        inAct2EruptingVent = true;
        break;
      }
    }
  }

  for (const ev of events) {
    if (ev.type === 'unitDamaged' && ev.unitId === 'player' && ev.sourceId !== 'burn_dot') {
      if (
        act2DamagedThisStep ||
        (ev.sourceType === 'vent' && inAct2EruptingVent) ||
        (ev.sourceType === 'slag' && act2BurnActive)
      ) {
        continue;
      }
      const pos = must(pe.get(Position));
      const src = findHazardSourceOrigin(state, ev.sourceType, ev.sourceId, pos.x, pos.z);
      if (ev.sourceType === 'slag') {
        // Shock raises incoming damage; the most a blast takes holds with it too.
        const share = HAZARD_TUNING.slag.maxPlayerShare / Math.max(1, ailmentIncomingDamageMult(s));
        const amount = Math.min(ev.amount, must(pe.get(Health)).max * share);
        const cause = { kind: 'explosion', source: { id: 'slag' } } as const;
        hurtPlayer(s, amount, src.x, src.z, 0, null, { cause });
      } else hazardHit(s, ev.amount, src.x, src.z, ev.sourceType);
    } else if (ev.type === 'pressureVentHit' && ev.unitId === 'player') {
      if (act2DamagedThisStep || inAct2EruptingVent) continue;
      const P = must(pe.get(Player));
      const h = must(pe.get(Health));
      if (P.state !== 'dead' && h.hp > 0 && P.iframes === 0) {
        const pos = must(pe.get(Position));
        const body = must(pe.get(Body));
        moveCircle(s.nav, pos, ev.knockbackX, ev.knockbackZ, body.radius);
        pe.set(Position, pos);
      }
    } else if (ev.type === 'ailmentBuildup' && ev.unitId === 'player') {
      if (ev.ailment === 'burn' || ev.ailment === 'shock') {
        const prev = ev.ailment === 'burn' ? prevBurn : prevShock;
        const delta = round4((ev.triggered ? HAZARD_TUNING.ailments.threshold : 0) + ev.buildup - prev);
        if (ev.ailment === 'burn') prevBurn = ev.buildup;
        else prevShock = ev.buildup;
        const skipFoundryBurn = ev.ailment === 'burn' && act2BurnActive;
        if (!skipFoundryBurn && delta > 0) {
          applyAilmentBuildup(s, ev.ailment, delta, ev.sourceId);
        }
        if (ev.ailment === 'burn') {
          playerUnit.burnBuildup = 0;
          playerUnit.burnActive = false;
          playerUnit.burnSteps = 0;
          playerUnit.burnTickTimer = 0;
        } else {
          playerUnit.shockBuildup = 0;
          playerUnit.shockActive = false;
          playerUnit.shockSteps = 0;
        }
      }
    }
  }
}
