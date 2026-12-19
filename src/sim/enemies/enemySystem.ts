/**
 * Pure simulation Sector 01 Enemy AI, Aggro Propagation, Telegraphing, and Affix Behavior.
 *
 * Uses Koota ECS world & traits with deterministic fixed-step (1/60s) updates.
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG).
 */

import { createWorld, type Entity, trait, type World } from 'koota';
import { createRng, deriveSeed, type Rng } from '../rng';
import {
  AFFIX_DEFS,
  AFFIX_IDS,
  type AffixDef,
  type AffixId,
  type AilmentKind,
  computeEnemyStats,
  ENEMY_ROSTER,
  resolveAffix,
  type Sector1EnemyKind,
} from './roster';

export const STEP_S = 1 / 60;

export type EnemyState = 'idle' | 'pursuing' | 'windup' | 'recover' | 'dead';

export const S1Enemy = trait({
  id: 0,
  kind: 'standin' as Sector1EnemyKind,
  state: 'idle' as EnemyState,
  stateSteps: 0,
  awake: false,
  squadId: 0,
  elite: false,
  affixId: '' as AffixId | '',
  affix: '',
  rimColor: '',
  icon: '',
  hp: 25,
  maxHp: 25,
  damage: 8,
  baseDamage: 8,
  armor: 0,
  speed: 3.2,
  radius: 0.4,
  attackRange: 1.6,
  attackCooldown: 0,
  cooldownDuration: 40,
  telegraphSteps: 20,
  telegraphRemaining: 0,
  telegraphing: false,
  aggroRadius: 9,
  lootTierBonus: 0,
  scripBonus: 0,
});

export const S1Position = trait({
  x: 0,
  z: 0,
  prevX: 0,
  prevZ: 0,
});

export const S1Velocity = trait({
  x: 0,
  z: 0,
});

export const S1Facing = trait({
  angle: 0,
});

export const S1Projectile = trait({
  id: 0,
  kind: 'heretic' as Sector1EnemyKind,
  sourceId: 0,
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  damage: 0,
  radius: 0.3,
  ttl: 120,
  affixId: '' as AffixId | '',
});

export interface PlayerAilments {
  thermalBurn: number;
  arcShock: number;
  corrosiveAcid: number;
}

export interface PlayerSimState {
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  ailments: PlayerAilments;
}

export type Sector1EnemyEvent =
  | {
      type: 'aggro';
      entityId: number;
      kind: Sector1EnemyKind;
      squadId: number;
      reason: 'proximity' | 'damage' | 'squad_propagation';
    }
  | {
      type: 'telegraph_start';
      entityId: number;
      kind: Sector1EnemyKind;
      x: number;
      z: number;
      targetX: number;
      targetZ: number;
      steps: number;
    }
  | {
      type: 'melee_attack';
      entityId: number;
      kind: Sector1EnemyKind;
      x: number;
      z: number;
      damage: number;
      hitPlayer: boolean;
      affix: string | null;
    }
  | {
      type: 'ranged_fire';
      entityId: number;
      kind: Sector1EnemyKind;
      projectileId: number;
      x: number;
      z: number;
      targetX: number;
      targetZ: number;
      damage: number;
      affix: string | null;
    }
  | {
      type: 'ailment_buildup';
      sourceId: number;
      ailment: AilmentKind;
      amount: number;
      total: number;
      trigger: 'proximity' | 'hit';
    }
  | {
      type: 'player_hit';
      sourceId: number;
      damage: number;
      hp: number;
    }
  | {
      type: 'enemy_death';
      entityId: number;
      kind: Sector1EnemyKind;
      elite: boolean;
      affix: string | null;
      x: number;
      z: number;
      lootTierBonus: number;
      scripBonus: number;
    };

export interface EnemySnapshot {
  readonly id: number;
  readonly kind: Sector1EnemyKind;
  readonly state: EnemyState;
  readonly awake: boolean;
  readonly squadId: number;
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly attackRange: number;
  readonly aggroRadius: number;
  readonly attackCooldown: number;
  readonly telegraphing: boolean;
  readonly telegraphRemaining: number;
  readonly elite: boolean;
  readonly affix: string | null;
  readonly affixId: AffixId | null;
  readonly rimColor: string | null;
  readonly icon: string | null;
  readonly lootTierBonus: number;
  readonly scripBonus: number;
}

export interface ProjectileSnapshot {
  readonly id: number;
  readonly kind: Sector1EnemyKind;
  readonly sourceId: number;
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly damage: number;
  readonly radius: number;
  readonly ttl: number;
}

export interface Sector1Snapshot {
  readonly tick: number;
  readonly player: {
    readonly x: number;
    readonly z: number;
    readonly radius: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly ailments: Readonly<PlayerAilments>;
  };
  readonly enemies: readonly EnemySnapshot[];
  readonly projectiles: readonly ProjectileSnapshot[];
}

export interface Sector1EnemySim {
  readonly seed: number;
  readonly world: World;
  readonly rng: Rng;
  tick: number;
  nextId: number;
  readonly player: PlayerSimState;
  readonly events: Sector1EnemyEvent[];
}

export interface CreateSimOptions {
  seed?: number;
  player?: {
    x?: number;
    z?: number;
    radius?: number;
    hp?: number;
    maxHp?: number;
  };
}

export function createSector1EnemySim(options: CreateSimOptions = {}): Sector1EnemySim {
  const seed = (options.seed ?? 7) | 0;
  const maxHp = options.player?.maxHp ?? 100;
  return {
    seed,
    world: createWorld(),
    rng: createRng(deriveSeed(seed, 'sector1-enemies')),
    tick: 0,
    nextId: 1,
    player: {
      x: options.player?.x ?? 0,
      z: options.player?.z ?? 0,
      radius: options.player?.radius ?? 0.4,
      hp: options.player?.hp ?? maxHp,
      maxHp,
      ailments: {
        thermalBurn: 0,
        arcShock: 0,
        corrosiveAcid: 0,
      },
    },
    events: [],
  };
}

export function destroySector1EnemySim(sim: Sector1EnemySim): void {
  sim.world.destroy();
  sim.events.length = 0;
}

export interface SpawnEnemyOptions {
  kind: Sector1EnemyKind;
  x: number;
  z: number;
  squadId?: number;
  elite?: boolean;
  affix?: string | AffixId;
  level?: number;
  awake?: boolean;
}

export function spawnEnemy(sim: Sector1EnemySim, options: SpawnEnemyOptions): Entity {
  const base = ENEMY_ROSTER[options.kind];
  let resolvedAffix: AffixDef | undefined;

  if (options.affix !== undefined) {
    resolvedAffix = resolveAffix(options.affix);
    if (!resolvedAffix) {
      throw new Error(`Unknown enemy affix: ${options.affix}`);
    }
  } else if (options.elite) {
    const pickedId = sim.rng.pick(AFFIX_IDS);
    resolvedAffix = AFFIX_DEFS[pickedId];
  }

  const isElite = Boolean(options.elite || resolvedAffix !== undefined);
  const computed = computeEnemyStats(options.kind, {
    elite: isElite,
    affix: resolvedAffix?.id ?? null,
    level: options.level ?? 1,
  });

  const awake = options.awake ?? false;
  const angle = Math.atan2(sim.player.x - options.x, sim.player.z - options.z);
  const id = sim.nextId++;

  return sim.world.spawn(
    S1Enemy({
      id,
      kind: options.kind,
      state: awake ? 'pursuing' : 'idle',
      stateSteps: 0,
      awake,
      squadId: options.squadId ?? 0,
      elite: isElite,
      affixId: resolvedAffix?.id ?? '',
      affix: resolvedAffix?.name ?? '',
      rimColor: resolvedAffix?.rimColor ?? '',
      icon: resolvedAffix?.icon ?? '',
      hp: computed.hp,
      maxHp: computed.hp,
      damage: computed.damage,
      baseDamage: base.damage,
      armor: computed.armor,
      speed: computed.speed,
      radius: computed.radius,
      attackRange: base.attackRange,
      attackCooldown: 0,
      cooldownDuration: base.attackCooldown,
      telegraphSteps: base.telegraphSteps,
      telegraphRemaining: 0,
      telegraphing: false,
      aggroRadius: base.aggroRadius,
      lootTierBonus: resolvedAffix?.lootTierBonus ?? (isElite ? 1 : 0),
      scripBonus: resolvedAffix?.scripBonus ?? (isElite ? 15 : 0),
    }),
    S1Position({
      x: options.x,
      z: options.z,
      prevX: options.x,
      prevZ: options.z,
    }),
    S1Velocity({ x: 0, z: 0 }),
    S1Facing({ angle }),
  );
}

function must<T>(val: T | undefined, label: string): T {
  if (val === undefined) throw new Error(`Missing component: ${label}`);
  return val;
}

function applyAilmentBuildup(
  sim: Sector1EnemySim,
  sourceId: number,
  ailment: AilmentKind,
  amount: number,
  trigger: 'proximity' | 'hit',
): void {
  if (amount <= 0) return;
  let total = 0;
  switch (ailment) {
    case 'thermal_burn':
      sim.player.ailments.thermalBurn += amount;
      total = sim.player.ailments.thermalBurn;
      break;
    case 'arc_shock':
      sim.player.ailments.arcShock += amount;
      total = sim.player.ailments.arcShock;
      break;
    case 'corrosive_acid':
      sim.player.ailments.corrosiveAcid += amount;
      total = sim.player.ailments.corrosiveAcid;
      break;
  }
  sim.events.push({
    type: 'ailment_buildup',
    sourceId,
    ailment,
    amount,
    total,
    trigger,
  });
}

function canPropagateAggro(
  awakeSquadId: number,
  awakeX: number,
  awakeZ: number,
  awakeAggroRadius: number,
  idleSquadId: number,
  idleX: number,
  idleZ: number,
  idleAggroRadius: number,
): boolean {
  const maxRadius = Math.max(awakeAggroRadius, idleAggroRadius);
  const dist = Math.hypot(idleX - awakeX, idleZ - awakeZ);
  if (dist > maxRadius) return false;
  if (awakeSquadId > 0 && idleSquadId > 0) {
    return awakeSquadId === idleSquadId;
  }
  return true;
}

function propagateAggro(sim: Sector1EnemySim): void {
  const entities = [...sim.world.query(S1Enemy, S1Position)];
  let changed = true;
  while (changed) {
    changed = false;
    for (const source of entities) {
      const srcE = must(source.get(S1Enemy), 'S1Enemy');
      if (!srcE.awake || srcE.state === 'dead') continue;
      const srcPos = must(source.get(S1Position), 'S1Position');

      for (const target of entities) {
        if (target === source) continue;
        const tgtE = must(target.get(S1Enemy), 'S1Enemy');
        if (tgtE.awake || tgtE.state !== 'idle') continue;
        const tgtPos = must(target.get(S1Position), 'S1Position');

        if (
          canPropagateAggro(
            srcE.squadId,
            srcPos.x,
            srcPos.z,
            srcE.aggroRadius,
            tgtE.squadId,
            tgtPos.x,
            tgtPos.z,
            tgtE.aggroRadius,
          )
        ) {
          tgtE.awake = true;
          tgtE.state = 'pursuing';
          tgtE.stateSteps = 0;
          target.set(S1Enemy, tgtE);
          sim.events.push({
            type: 'aggro',
            entityId: tgtE.id,
            kind: tgtE.kind,
            squadId: tgtE.squadId,
            reason: 'squad_propagation',
          });
          changed = true;
        }
      }
    }
  }
}

/**
 * Applies incoming damage to an enemy entity.
 * Awakens the damaged enemy (unless killed) and propagates aggro to nearby squad members.
 */
export function damageEnemy(sim: Sector1EnemySim, entity: Entity, rawDamage: number): number {
  const enemy = entity.get(S1Enemy);
  const pos = entity.get(S1Position);
  if (!enemy || !pos || enemy.state === 'dead' || rawDamage <= 0) return 0;

  const effectiveDamage = Math.max(1, rawDamage - enemy.armor);
  enemy.hp = Math.max(0, enemy.hp - effectiveDamage);

  if (!enemy.awake) {
    enemy.awake = true;
    if (enemy.state === 'idle') {
      enemy.state = 'pursuing';
      enemy.stateSteps = 0;
    }
    sim.events.push({
      type: 'aggro',
      entityId: enemy.id,
      kind: enemy.kind,
      squadId: enemy.squadId,
      reason: 'damage',
    });
  }

  entity.set(S1Enemy, enemy);
  propagateAggro(sim);

  if (enemy.hp <= 0) {
    enemy.state = 'dead';
    enemy.telegraphing = false;
    enemy.telegraphRemaining = 0;
    entity.set(S1Enemy, enemy);
    entity.set(S1Velocity, { x: 0, z: 0 });

    const affixDef = enemy.affixId ? AFFIX_DEFS[enemy.affixId] : undefined;
    if (affixDef && affixDef.deathExplosionRadius > 0) {
      const distToPlayer = Math.hypot(sim.player.x - pos.x, sim.player.z - pos.z);
      if (distToPlayer <= affixDef.deathExplosionRadius + sim.player.radius) {
        const blastDamage = enemy.damage * affixDef.deathExplosionDamageMult;
        sim.player.hp = Math.max(0, sim.player.hp - blastDamage);
        sim.events.push({
          type: 'player_hit',
          sourceId: enemy.id,
          damage: blastDamage,
          hp: sim.player.hp,
        });
      }
    }

    sim.events.push({
      type: 'enemy_death',
      entityId: enemy.id,
      kind: enemy.kind,
      elite: enemy.elite,
      affix: enemy.affix || null,
      x: pos.x,
      z: pos.z,
      lootTierBonus: enemy.lootTierBonus,
      scripBonus: enemy.scripBonus,
    });
  }

  return effectiveDamage;
}

function beginWindup(sim: Sector1EnemySim, entity: Entity, pos: { x: number; z: number }): void {
  const rec = must(entity.get(S1Enemy), 'S1Enemy');
  rec.state = 'windup';
  rec.stateSteps = 0;
  rec.telegraphing = true;
  rec.telegraphRemaining = rec.telegraphSteps;
  entity.set(S1Enemy, rec);
  entity.set(S1Velocity, { x: 0, z: 0 });
  sim.events.push({
    type: 'telegraph_start',
    entityId: rec.id,
    kind: rec.kind,
    x: pos.x,
    z: pos.z,
    targetX: sim.player.x,
    targetZ: sim.player.z,
    steps: rec.telegraphSteps,
  });
}

function executeEnemyAttack(sim: Sector1EnemySim, entity: Entity, pos: { x: number; z: number }): void {
  const rec = must(entity.get(S1Enemy), 'S1Enemy');
  const def = ENEMY_ROSTER[rec.kind];
  const affixDef = rec.affixId ? AFFIX_DEFS[rec.affixId] : undefined;
  const dx = sim.player.x - pos.x;
  const dz = sim.player.z - pos.z;
  const dist = Math.hypot(dx, dz);

  rec.telegraphing = false;
  rec.telegraphRemaining = 0;
  rec.attackCooldown = rec.cooldownDuration;
  rec.state = 'recover';
  rec.stateSteps = 0;

  if (def.role === 'melee') {
    const hitPlayer = dist <= rec.attackRange + sim.player.radius;
    if (hitPlayer) {
      sim.player.hp = Math.max(0, sim.player.hp - rec.damage);
      sim.events.push({
        type: 'player_hit',
        sourceId: rec.id,
        damage: rec.damage,
        hp: sim.player.hp,
      });
      if (affixDef?.ailment) {
        const buildup = affixDef.ailment.hitBuildup * affixDef.damageMult;
        applyAilmentBuildup(sim, rec.id, affixDef.ailment.kind, buildup, 'hit');
      }
    }
    sim.events.push({
      type: 'melee_attack',
      entityId: rec.id,
      kind: rec.kind,
      x: pos.x,
      z: pos.z,
      damage: rec.damage,
      hitPlayer,
      affix: rec.affix || null,
    });
  } else {
    const dirX = dist > 1e-6 ? dx / dist : 0;
    const dirZ = dist > 1e-6 ? dz / dist : 1;
    const vx = dirX * def.projectileSpeed;
    const vz = dirZ * def.projectileSpeed;
    const ttl = Math.max(15, Math.ceil(((rec.attackRange + 4) / Math.max(1, def.projectileSpeed)) * 60));
    const projId = sim.nextId++;
    sim.world.spawn(
      S1Projectile({
        id: projId,
        kind: rec.kind,
        sourceId: rec.id,
        x: pos.x,
        z: pos.z,
        vx,
        vz,
        damage: rec.damage,
        radius: def.projectileRadius,
        ttl,
        affixId: rec.affixId,
      }),
    );
    sim.events.push({
      type: 'ranged_fire',
      entityId: rec.id,
      kind: rec.kind,
      projectileId: projId,
      x: pos.x,
      z: pos.z,
      targetX: sim.player.x,
      targetZ: sim.player.z,
      damage: rec.damage,
      affix: rec.affix || null,
    });
  }

  entity.set(S1Enemy, rec);
}

/** Advances the Sector 01 enemy simulation by exactly one fixed step (1/60 s). */
export function step(sim: Sector1EnemySim): void {
  sim.tick += 1;
  sim.events.length = 0;

  const enemies = [...sim.world.query(S1Enemy, S1Position, S1Velocity, S1Facing)];

  // 1. Direct proximity aggro check for idle enemies.
  for (const entity of enemies) {
    const rec = must(entity.get(S1Enemy), 'S1Enemy');
    if (rec.state !== 'idle' || rec.awake) continue;
    const pos = must(entity.get(S1Position), 'S1Position');
    const dist = Math.hypot(sim.player.x - pos.x, sim.player.z - pos.z);
    if (dist <= rec.aggroRadius) {
      rec.awake = true;
      rec.state = 'pursuing';
      rec.stateSteps = 0;
      entity.set(S1Enemy, rec);
      sim.events.push({
        type: 'aggro',
        entityId: rec.id,
        kind: rec.kind,
        squadId: rec.squadId,
        reason: 'proximity',
      });
    }
  }

  // 2. Squad aggro propagation within aggroRadius.
  propagateAggro(sim);

  // 3. Collect live Pack Commander rally auras.
  const commanders: Array<{ x: number; z: number; radius: number; speedMult: number }> = [];
  for (const entity of enemies) {
    const rec = must(entity.get(S1Enemy), 'S1Enemy');
    if (rec.state === 'dead' || !rec.awake || rec.affixId !== 'pack_commander') continue;
    const pos = must(entity.get(S1Position), 'S1Position');
    const def = AFFIX_DEFS.pack_commander;
    commanders.push({ x: pos.x, z: pos.z, radius: def.rallyRadius, speedMult: def.allySpeedMult });
  }

  // 4. Update each enemy's pursuit, windup/telegraph, attack, and affix aura.
  for (const entity of enemies) {
    const rec = must(entity.get(S1Enemy), 'S1Enemy');
    const pos = must(entity.get(S1Position), 'S1Position');
    pos.prevX = pos.x;
    pos.prevZ = pos.z;

    if (rec.state === 'dead') {
      entity.set(S1Position, pos);
      entity.set(S1Velocity, { x: 0, z: 0 });
      continue;
    }

    if (rec.state === 'idle') {
      entity.set(S1Position, pos);
      entity.set(S1Velocity, { x: 0, z: 0 });
      continue;
    }

    const dx = sim.player.x - pos.x;
    const dz = sim.player.z - pos.z;
    const dist = Math.hypot(dx, dz);
    entity.set(S1Facing, { angle: Math.atan2(dx, dz) });

    if (rec.state !== 'windup' && rec.attackCooldown > 0) {
      rec.attackCooldown -= 1;
    }

    let rallySpeedMult = 1;
    for (const cmd of commanders) {
      if (Math.hypot(pos.x - cmd.x, pos.z - cmd.z) <= cmd.radius) {
        rallySpeedMult = Math.max(rallySpeedMult, cmd.speedMult);
      }
    }
    const moveSpeed = rec.speed * rallySpeedMult;
    const def = ENEMY_ROSTER[rec.kind];

    if (rec.state === 'recover') {
      rec.stateSteps += 1;
      entity.set(S1Velocity, { x: 0, z: 0 });
      if (rec.stateSteps >= 1) {
        rec.state = 'pursuing';
        rec.stateSteps = 0;
      }
      entity.set(S1Enemy, rec);
    } else if (rec.state === 'windup') {
      rec.stateSteps += 1;
      rec.telegraphRemaining = Math.max(0, rec.telegraphRemaining - 1);
      entity.set(S1Velocity, { x: 0, z: 0 });
      if (rec.telegraphRemaining === 0) {
        entity.set(S1Enemy, rec);
        executeEnemyAttack(sim, entity, pos);
      } else {
        rec.telegraphing = true;
        entity.set(S1Enemy, rec);
      }
    } else if (rec.state === 'pursuing') {
      rec.stateSteps += 1;
      if (dist <= rec.attackRange) {
        if (rec.attackCooldown === 0) {
          entity.set(S1Enemy, rec);
          beginWindup(sim, entity, pos);
        } else if (def.role === 'ranged' && def.keepMin > 0 && dist < def.keepMin && dist > 1e-6) {
          const backSpeed = moveSpeed * 0.6;
          const vx = (-dx / dist) * backSpeed;
          const vz = (-dz / dist) * backSpeed;
          pos.x += vx * STEP_S;
          pos.z += vz * STEP_S;
          entity.set(S1Velocity, { x: vx, z: vz });
          entity.set(S1Enemy, rec);
        } else {
          entity.set(S1Velocity, { x: 0, z: 0 });
          entity.set(S1Enemy, rec);
        }
      } else {
        const dirX = dist > 1e-6 ? dx / dist : 0;
        const dirZ = dist > 1e-6 ? dz / dist : 0;
        const vx = dirX * moveSpeed;
        const vz = dirZ * moveSpeed;
        pos.x += vx * STEP_S;
        pos.z += vz * STEP_S;
        const newDist = Math.hypot(sim.player.x - pos.x, sim.player.z - pos.z);
        if (newDist <= rec.attackRange) {
          entity.set(S1Velocity, { x: 0, z: 0 });
          entity.set(S1Enemy, rec);
          if (rec.attackCooldown === 0) {
            beginWindup(sim, entity, pos);
          }
        } else {
          entity.set(S1Velocity, { x: vx, z: vz });
          entity.set(S1Enemy, rec);
        }
      }
    }

    entity.set(S1Position, pos);

    // 5. Affix proximity ailment pulse (e.g., Thermal Slag, Arc-Charged, Corrosive Leak).
    const latestRec = must(entity.get(S1Enemy), 'S1Enemy');
    if (latestRec.state !== 'dead' && latestRec.affixId) {
      const affixDef = AFFIX_DEFS[latestRec.affixId];
      if (affixDef.ailment) {
        const curDist = Math.hypot(sim.player.x - pos.x, sim.player.z - pos.z);
        if (curDist <= affixDef.ailment.proximityRange + sim.player.radius) {
          const amount = affixDef.ailment.proximityBuildupPerStep * affixDef.damageMult;
          applyAilmentBuildup(sim, latestRec.id, affixDef.ailment.kind, amount, 'proximity');
        }
      }
    }
  }

  // 6. Advance active projectiles and check player collision.
  for (const projEntity of [...sim.world.query(S1Projectile)]) {
    const proj = must(projEntity.get(S1Projectile), 'S1Projectile');
    proj.x += proj.vx * STEP_S;
    proj.z += proj.vz * STEP_S;
    proj.ttl -= 1;

    const hitDist = Math.hypot(sim.player.x - proj.x, sim.player.z - proj.z);
    if (hitDist <= proj.radius + sim.player.radius) {
      sim.player.hp = Math.max(0, sim.player.hp - proj.damage);
      sim.events.push({
        type: 'player_hit',
        sourceId: proj.sourceId,
        damage: proj.damage,
        hp: sim.player.hp,
      });
      if (proj.affixId) {
        const affixDef = AFFIX_DEFS[proj.affixId];
        if (affixDef.ailment) {
          const buildup = affixDef.ailment.hitBuildup * affixDef.damageMult;
          applyAilmentBuildup(sim, proj.sourceId, affixDef.ailment.kind, buildup, 'hit');
        }
      }
      projEntity.destroy();
    } else if (proj.ttl <= 0) {
      projEntity.destroy();
    } else {
      projEntity.set(S1Projectile, proj);
    }
  }
}

/** Advances the simulation by `count` fixed steps and returns all emitted events. */
export function stepMany(sim: Sector1EnemySim, count: number): Sector1EnemyEvent[] {
  const allEvents: Sector1EnemyEvent[] = [];
  for (let i = 0; i < count; i++) {
    step(sim);
    allEvents.push(...sim.events);
  }
  return allEvents;
}

/** Returns a deterministic read-only snapshot of the ECS simulation state. */
export function snapshot(sim: Sector1EnemySim): Sector1Snapshot {
  const enemies: EnemySnapshot[] = [];
  for (const entity of sim.world.query(S1Enemy, S1Position, S1Velocity)) {
    const rec = must(entity.get(S1Enemy), 'S1Enemy');
    const pos = must(entity.get(S1Position), 'S1Position');
    const vel = must(entity.get(S1Velocity), 'S1Velocity');
    enemies.push({
      id: rec.id,
      kind: rec.kind,
      state: rec.state,
      awake: rec.awake,
      squadId: rec.squadId,
      x: pos.x,
      z: pos.z,
      vx: vel.x,
      vz: vel.z,
      hp: rec.hp,
      maxHp: rec.maxHp,
      damage: rec.damage,
      armor: rec.armor,
      speed: rec.speed,
      radius: rec.radius,
      attackRange: rec.attackRange,
      aggroRadius: rec.aggroRadius,
      attackCooldown: rec.attackCooldown,
      telegraphing: rec.telegraphing,
      telegraphRemaining: rec.telegraphRemaining,
      elite: rec.elite,
      affix: rec.affix || null,
      affixId: rec.affixId || null,
      rimColor: rec.rimColor || null,
      icon: rec.icon || null,
      lootTierBonus: rec.lootTierBonus,
      scripBonus: rec.scripBonus,
    });
  }

  const projectiles: ProjectileSnapshot[] = [];
  for (const projEntity of sim.world.query(S1Projectile)) {
    const proj = must(projEntity.get(S1Projectile), 'S1Projectile');
    projectiles.push({
      id: proj.id,
      kind: proj.kind,
      sourceId: proj.sourceId,
      x: proj.x,
      z: proj.z,
      vx: proj.vx,
      vz: proj.vz,
      damage: proj.damage,
      radius: proj.radius,
      ttl: proj.ttl,
    });
  }

  return {
    tick: sim.tick,
    player: {
      x: sim.player.x,
      z: sim.player.z,
      radius: sim.player.radius,
      hp: sim.player.hp,
      maxHp: sim.player.maxHp,
      ailments: { ...sim.player.ailments },
    },
    enemies,
    projectiles,
  };
}
