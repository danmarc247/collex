import type { Actions } from './actions';
import { applyCommands } from './commands';
import type { Sector2ProgressionOps } from './content/contracts';
import { ensureDefaultSectorsRegistered, getSectorOps, listSectorModules } from './content/registry';
import { godStep } from './debugSandbox';
import { entityIndex } from './entityIndex';
import type { SimEvent } from './events';
import { updateFlow } from './nav';
import { runPhases, simulationSchedule } from './phases';
import { type Sim, STEP } from './sim';
import { syncAdrenalineMoveSpeed } from './systems/adrenalineSpeed';
import { enemyAilmentStep } from './systems/ailmentCombos';
import { ailmentStep, applyAilmentBuildup } from './systems/ailments';
import { corpseStep } from './systems/combat';
import { enemyStep } from './systems/enemies';
import { finaleActions, finaleHoldsEnemies } from './systems/finaleRuntime';
import {
  hasEquipmentChanged,
  interactStep,
  refreshStats,
  stepPrologue,
  syncPassivesForLevel,
  updateNear,
} from './systems/flow';
import { hazardDamageStep } from './systems/hazardTicks';
import { recordHubBountyEvents } from './systems/hubStorage';
import { emit, inventory, must, run, type SimInternal } from './systems/internal';
import { MANUAL_GEAR_PICKUP_RADIUS, pickupNearestItemDrop, pickupStep } from './systems/loot';
import { npcStep } from './systems/npcs';
import { expirePaint } from './systems/paint';
import { pendingHitStep } from './systems/pendingHits';
import { decoyStep, playerStep, stimStep } from './systems/player';
import { stimInjected } from './systems/playerRecovery';
import { pointStep } from './systems/pointOfInterest';
import { projectileStep } from './systems/projectiles';
import { explosionStep } from './systems/props';
import { type ProvingPlayerInput, stepProvingBay } from './systems/provingBay';
import { preserveTrainingStim } from './systems/provingBay/playerSafety';
import { ratingStep } from './systems/rating';
import { relicsAfterPlayer, relicsAtStepEnd } from './systems/relics';
import { getSkillLoadout, skillsStep } from './systems/skills';
import { getPassiveSkillsState, onSurvivalDodge, survivalPassiveStep } from './systems/survivalPassives';
import { checkTravel } from './systems/waypointTravel';
import { stepFloorHazards } from './systems/worldFloorHazards';
import { Clock, Facing, Health, Player, Position, PrevPosition, Velocity } from './traits';
import { PLAYER } from './tuning';
import { isFoundryGround } from './zones/foundryGround';

export type { SimSummary } from './sim';
export { STEP } from './sim';

const CONSUMABLE_CUES = {
  coolantUsed: 'coolant_used',
  cleatsOn: 'cleats_on',
  cleatsOff: 'cleats_off',
} as const;

const worldPrevInteract = new WeakMap<object, boolean>();

/** Copies current transforms into the previous ones, for render interpolation. */
function copyPrev(sim: SimInternal): void {
  sim.world.query(Position, PrevPosition).useStores(([now, prev], entities) => {
    for (const e of entities) {
      const row = entityIndex(e as number);
      prev.x[row] = now.x[row] as number;
      prev.z[row] = now.z[row] as number;
    }
  });
  sim.world.query(Facing).useStores(([facing], entities) => {
    for (const e of entities) {
      const row = entityIndex(e as number);
      facing.prev[row] = facing.angle[row] as number;
    }
  });
}

export { deployToSector } from './deploy';

/**
 * One fixed simulation step (1/60 s; `dt` is ignored). Clears `sim.events` first, consumes
 * `actions.commands` and clears `actions.moveTo` on arrival or key input.
 */
export function step(sim: Sim, actions: Actions, _dt?: number): void {
  const s = sim as SimInternal;
  const phases = simulationSchedule(s.world);
  s.events.length = 0;
  s.traveled = false;
  const clock = must(s.world.get(Clock));
  s.world.set(Clock, { seed: clock.seed, tick: clock.tick + 1 });
  if (s.paintDecaySteps) expirePaint(s, clock.tick + 1);
  copyPrev(s);
  applyCommands(s, actions);
  if (phases) runPhases(phases, 'commands', s, actions);
  if (s.statsDirty || hasEquipmentChanged(s)) refreshStats(s);
  else syncPassivesForLevel(s);
  // Before playerStep, so a decoy dropped this step keeps its full lifetime (gone at T + 121).
  decoyStep(s);
  const rPreHazard = run(s.world);
  if (
    rPreHazard.flow === 'playing' &&
    isFoundryGround(rPreHazard.scene, s.level.tilesetId) &&
    s.player &&
    s.act2Hazards
  ) {
    const pe = s.player;
    const pos = must(pe.get(Position));
    const vel = must(pe.get(Velocity));
    const P = must(pe.get(Player));
    const moveLen = Math.hypot(actions.moveX, actions.moveZ);
    const speedCap = PLAYER.speed * (1 + (s.p.stats.moveSpeedPct ?? 0) / 100);
    const inputVelX = moveLen > 1e-4 ? (actions.moveX / Math.max(1, moveLen)) * speedCap : 0;
    const inputVelZ = moveLen > 1e-4 ? (actions.moveZ / Math.max(1, moveLen)) * speedCap : 0;
    const levelZone = s.level.zoneId;
    const hazardZoneId =
      s.act2Hazards.zoneId !== 'hub_foundry'
        ? s.act2Hazards.zoneId
        : levelZone === 'sodium_lightbox' || levelZone === 'ferrofluid_forge' || levelZone === 'amber_dew'
          ? levelZone
          : 'sodium_lightbox';
    const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
    const hazardRes = s2Ops?.stepAct2Hazards(s, {
      zoneId: hazardZoneId,
      playerX: pos.x,
      playerZ: pos.z,
      inputVelX,
      inputVelZ,
      currentVelX: vel.x,
      currentVelZ: vel.z,
      gearThermalResistPct: s.p.stats.resistBurnPct ?? 0,
      dodging: P.state === 'dodge',
    });
    if (hazardRes) {
      for (const hev of hazardRes.events) {
        switch (hev.type) {
          case 'ferroSurgePhase':
            emit(s, {
              type: 'hazard',
              kind: 'ferro_surge',
              zoneId: hazardRes.zoneId,
              value: hev.surgeLevel,
            });
            break;
          case 'ventTelegraph':
            emit(s, {
              type: 'hazard',
              kind: 'vent_telegraph',
              zoneId: hazardRes.zoneId,
              x: hev.x,
              z: hev.z,
              radius: hev.radius,
              value: hev.telegraphSteps,
            });
            break;
          case 'ventErupt':
            emit(s, {
              type: 'hazard',
              kind: 'vent_erupt',
              zoneId: hazardRes.zoneId,
              x: hev.x,
              z: hev.z,
              radius: hev.radius,
            });
            break;
          case 'thermalWarning':
            emit(s, {
              type: 'hazard',
              kind: 'thermal_warning',
              zoneId: hazardRes.zoneId,
              value: hev.thermalMeter,
            });
            break;
          case 'thermalOverheat':
            emit(s, {
              type: 'hazard',
              kind: 'thermal_overheat',
              zoneId: hazardRes.zoneId,
              value: hev.thermalMeter,
            });
            break;
          case 'heatShieldAbsorb':
            emit(s, {
              type: 'hazard',
              kind: 'heat_shield_absorb',
              zoneId: hazardRes.zoneId,
              value: hev.absorbed,
            });
            break;
          case 'heatShieldExpired':
            emit(s, {
              type: 'hazard',
              kind: 'heat_shield_expired',
              zoneId: hazardRes.zoneId,
              value: hev.previousTier,
            });
            break;
          case 'coolantUsed':
          case 'cleatsOn':
          case 'cleatsOff':
            emit(s, {
              type: 'hazard',
              kind: CONSUMABLE_CUES[hev.type],
              zoneId: hazardRes.zoneId,
              x: pos.x,
              z: pos.z,
              value: hev.left,
            });
            break;
        }
      }
      if (hazardRes.burnBuildup > 0) {
        applyAilmentBuildup(s, 'burn', hazardRes.burnBuildup, `act2_hazard:${hazardRes.zoneId}`);
      }
      hazardDamageStep(s, hazardRes.damageTaken, pos.x, pos.z);
    }
  }
  checkTravel(s, actions);
  const allowed = finaleActions(s, actions);
  playerStep(s, allowed);
  if (allowed !== actions) actions.moveTo = allowed.moveTo;
  const passiveState = getPassiveSkillsState(s);
  for (const ev of s.events) {
    if (ev.type === 'dodge') {
      for (const proc of onSurvivalDodge(passiveState)) {
        emit(s, proc);
      }
      break;
    }
  }
  for (const ev of skillsStep(s, getSkillLoadout(s), allowed)) emit(s, ev as unknown as SimEvent);
  relicsAfterPlayer(s, getSkillLoadout(s));
  if (s.player) {
    const p = must(s.player.get(Position));
    updateFlow(s.nav, p.x, p.z);
  }
  if (phases) runPhases(phases, 'movement', s, actions);
  npcStep(s, actions.openStation);
  const heard = s.events.length;
  const listeners = s.npcs;
  if (!finaleHoldsEnemies(s)) {
    enemyStep(s);
    projectileStep(s);
    pendingHitStep(s);
    enemyAilmentStep(s);
  }
  explosionStep(s);
  stepFloorHazards(s, STEP);
  if (phases) runPhases(phases, 'combat', s, actions);
  corpseStep(s);
  pickupStep(s, actions.autoPickupScrip !== false || actions.interact);
  if (s.player) {
    const pe = s.player;
    const P = must(pe.get(Player));
    const h = must(pe.get(Health));
    const pos = must(pe.get(Position));
    const inv = inventory(s.world);
    const r = run(s.world);
    const passiveRes = survivalPassiveStep(passiveState, {
      hp: h.hp,
      maxHp: h.max,
      dead: r.flow === 'dead' || P.state === 'dead',
      stillSteps: P.stillSteps,
      level: s.level,
      x: pos.x,
      z: pos.z,
      stims: inv.stims,
      stimActive: s.p.stimSteps > 0,
      dodgeCooldown: P.dodgeCooldown,
    });
    for (const ev of passiveRes.events) emit(s, ev);
    if (passiveRes.stimTriggered) {
      if (!preserveTrainingStim(s)) inv.stims = passiveRes.stims;
      pe.set(Health, { hp: passiveRes.hp, max: h.max });
      s.p.stimSteps = passiveRes.stimSteps;
      s.p.stimPerStep = passiveRes.stimPerStep;
      stimInjected(s);
    }
    let playerDirty = false;
    if (passiveRes.dodgeCooldownBonusDecrement > 0 && P.dodgeCooldown > 0) {
      P.dodgeCooldown = Math.max(0, P.dodgeCooldown - passiveRes.dodgeCooldownBonusDecrement);
      playerDirty = true;
    }
    if (passiveRes.energyRegenMult > 1 && P.state !== 'dodge' && P.state !== 'dead') {
      const bonusEnergy = PLAYER.energyRegenPerSecond * STEP * (passiveRes.energyRegenMult - 1);
      const nextEnergy = Math.min(P.energyMax, P.energy + bonusEnergy);
      if (nextEnergy !== P.energy) {
        P.energy = nextEnergy;
        playerDirty = true;
      }
    }
    if (playerDirty) pe.set(Player, P);
    syncAdrenalineMoveSpeed(s, passiveRes.moveSpeedBonusPct);
  }
  stimStep(s);
  ailmentStep(s);
  relicsAtStepEnd(s);
  ratingStep(s);
  updateNear(s);
  ensureDefaultSectorsRegistered();
  const prevInteract = worldPrevInteract.get(s.world) ?? false;
  const interactPressed = actions.interact && !prevInteract;
  worldPrevInteract.set(s.world, actions.interact);
  s.interactPressed = interactPressed;
  for (const mod of listSectorModules()) {
    mod.onStep?.(s);
  }
  interactStep(s, actions);
  const pointTookInteract = pointStep(s, interactPressed && !s.traveled);
  if (interactPressed && !s.traveled && !pointTookInteract) {
    const r = run(s.world);
    const stationHasPriority = r.nearStation !== '' && (r.nearStation !== 'exit' || r.exitOpen);
    if (r.flow === 'playing' && !stationHasPriority) {
      pickupNearestItemDrop(s, MANUAL_GEAR_PICKUP_RADIUS);
    }
  }
  if (s.provingBay && run(s.world).scene === 'hub') {
    let playerInput: ProvingPlayerInput | undefined;
    if (s.player) {
      const pos = must(s.player.get(Position));
      const P = must(s.player.get(Player));
      playerInput = { x: pos.x, z: pos.z, energy: P.energy, energyMax: P.energyMax };
    }
    const res = stepProvingBay(s.provingBay, playerInput ? { player: playerInput } : undefined, s.events);
    if (s.player && res.playerEnergy !== null) {
      const P = must(s.player.get(Player));
      if (res.playerEnergy !== P.energy) {
        P.energy = res.playerEnergy;
        s.player.set(Player, P);
      }
    }
  }
  stepPrologue(s);
  recordHubBountyEvents(s);
  godStep(s);
  checkTravel(s, actions);
  // Combat after perception is heard once on the next step, unless the level changed.
  if (listeners && listeners === s.npcs)
    for (const event of s.events.slice(heard)) listeners.sounds.push(event);
  if (s.act2Hazards && run(s.world).flow === 'dead') {
    getSectorOps<Sector2ProgressionOps>('sector2')?.resetAct2HazardExposure(s);
  }
  if (phases) runPhases(phases, 'world', s, actions);
}
