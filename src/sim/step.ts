import { getStore } from 'koota';
import { applyCommands } from './commands';
import type { Sector2ProgressionOps } from './content/contracts';
import { ensureDefaultSectorsRegistered, getSectorOps, listSectorModules } from './content/registry';
import { godStep } from './debugSandbox';
import {
  ailmentStep,
  applyAilmentBuildup,
  blackoutStep,
  checkTravel,
  corpseStep,
  decoyStep,
  emit,
  enemyAilmentStep,
  enemyStep,
  expirePaint,
  explosionStep,
  finaleActions,
  finaleHoldsEnemies,
  getPassiveSkillsState,
  getSkillLoadout,
  hasEquipmentChanged,
  hazardDamageStep,
  interactStep,
  inventory,
  isFoundryGround,
  MANUAL_GEAR_PICKUP_RADIUS,
  must,
  npcStep,
  onSurvivalDodge,
  type ProvingPlayerInput,
  partnerStep,
  pendingHitStep,
  pickupNearestItemDrop,
  pickupStep,
  playerStep,
  pointStep,
  preserveTrainingStim,
  projectileStep,
  ratingStep,
  recordHubBountyEvents,
  refreshStats,
  relicsAfterPlayer,
  relicsAtStepEnd,
  repairStep,
  rogueInspectorStep,
  run,
  type SimInternal,
  skillsStep,
  starterPairStep,
  stepFloorHazards,
  stepPrologue,
  stepProvingBay,
  stepSector1Record,
  stepTrial,
  stimInjected,
  stimStep,
  survivalPassiveStep,
  syncAdrenalineMoveSpeed,
  syncPassivesForLevel,
  updateNear,
} from './systems';
import { PLAYER } from './tuning';
import type { Actions } from './world/actions';
import type { SimEvent } from './world/events';
import { updateFlow } from './world/nav';
import { runPhases, simulationSchedule } from './world/phases';
import { Q_FACING, Q_POS_PREV } from './world/queries';
import { type Sim, STEP } from './world/sim';
import { Clock, Facing, Health, Player, Position, PrevPosition, Velocity } from './world/traits';

export type { SimSummary } from './world/sim';
export { STEP } from './world/sim';

const CONSUMABLE_CUES = {
  coolantUsed: 'coolant_used',
  cleatsOn: 'cleats_on',
  cleatsOff: 'cleats_off',
} as const;

const worldPrevInteract = new WeakMap<object, boolean>();

/** Copies current transforms into the previous ones, for render interpolation. */
function copyPrev(sim: SimInternal): void {
  const world = sim.world;
  const moved = world.query(Q_POS_PREV);
  if (moved.length > 0) {
    const now = getStore(world, Position);
    const prev = getStore(world, PrevPosition);
    for (let i = 0; i < moved.length; i++) {
      const row = (moved[i] as number) & 0xfffff;
      prev.x[row] = now.x[row] as number;
      prev.z[row] = now.z[row] as number;
    }
  }
  const turned = world.query(Q_FACING);
  if (turned.length > 0) {
    const facing = getStore(world, Facing);
    for (let i = 0; i < turned.length; i++) {
      const row = (turned[i] as number) & 0xfffff;
      facing.prev[row] = facing.angle[row] as number;
    }
  }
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
  const supplies = inventory(s.world);
  if (supplies.stimCooldown) supplies.stimCooldown--;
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
    const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
    const hazardRes = s2Ops?.stepAct2Hazards(s, {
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
  blackoutStep(s);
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
      brokenProps: s.brokenProps,
      x: pos.x,
      z: pos.z,
      stims: inv.stimCooldown ? 0 : 1,
      stimHealPct: s.p.stats.stimHealPct,
      stimActive: s.p.stimSteps > 0,
      dodgeCooldown: P.dodgeCooldown,
    });
    for (const ev of passiveRes.events) emit(s, ev);
    if (passiveRes.stimTriggered) {
      preserveTrainingStim(s);
      pe.set(Health, { hp: passiveRes.hp, max: h.max });
      s.p.stimSteps = passiveRes.stimSteps;
      s.p.stimPerStep = passiveRes.stimPerStep;
      stimInjected(s);
    }
    let playerDirty = false;
    if (P.state !== 'dodge' && passiveRes.dodgeCooldownBonusDecrement > 0 && P.dodgeCooldown > 0) {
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
  starterPairStep(s);
  rogueInspectorStep(s);
  updateNear(s);
  ensureDefaultSectorsRegistered();
  const prevInteract = worldPrevInteract.get(s.world) ?? false;
  const interactPressed = actions.interact && !prevInteract;
  worldPrevInteract.set(s.world, actions.interact);
  s.interactPressed = interactPressed;
  for (const mod of listSectorModules()) {
    mod.onStep?.(s);
  }
  let pickedDropNearExit = false;
  if (interactPressed) {
    const rExit = run(s.world);
    if (rExit.flow === 'playing' && rExit.nearStation === 'exit' && rExit.exitOpen) {
      pickedDropNearExit = pickupNearestItemDrop(s, 1.6);
    }
  }
  if (!pickedDropNearExit) interactStep(s, actions);
  const pointTookInteract =
    pickedDropNearExit ||
    pointStep(s, interactPressed && !s.traveled) ||
    repairStep(s, interactPressed && !s.traveled);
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
    stepTrial(s);
  }
  stepPrologue(s);
  recordHubBountyEvents(s);
  stepSector1Record(s);
  godStep(s);
  checkTravel(s, actions);
  // Combat after perception is heard once on the next step, unless the level changed.
  if (listeners && listeners === s.npcs) {
    for (let i = heard; i < s.events.length; i++) listeners.sounds.push(s.events[i] as SimEvent);
  }
  if (s.act2Hazards && run(s.world).flow === 'dead') {
    getSectorOps<Sector2ProgressionOps>('sector2')?.resetAct2HazardExposure(s);
  }
  if (phases) runPhases(phases, 'world', s, actions);
  partnerStep(s);
}
