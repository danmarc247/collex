/**
 * Campaign level pacing: every Zone pays a fixed amount of XP and loot, whatever the number of enemies
 * is, and its enemies keep the Zone's level until the whole campaign is cleared.
 * Table: docs/engineering/campaign-zone-level-table.md.
 */

import type { Entity } from 'koota';
import { ensureDefaultSectorsRegistered, listSectorModules } from '../content/registry';
import { type LootMult, NO_LOOT_MULT } from '../items';
import type { Level } from '../level';
import { CAMPAIGN_XP, XP } from '../tuning';
import type { Sim } from '../world/sim';
import { run, type SimInternal } from './internal';
import { xpForLevel } from './rating';
import { activeReplay } from './replayContracts/active';
import { finishReplay } from './replayContracts/state';
import { endZoneRun, isContainerOpen, openContainer } from './zoneRuns';

export interface CampaignZoneRow {
  readonly id: string;
  /** Level of its enemies on the first pass; also the planned level of the player on arrival. */
  readonly level: number;
  /** Planned level of the player after a full clear. */
  readonly exitLevel: number;
}

const ZONE_LEVELS: readonly (readonly [id: string, level: number])[] = [
  ['corroded_noir', 1],
  ['subdeck_media', 3],
  ['cyanotype_vault', 5],
  ['sodium_lightbox', 7],
  ['ferrofluid_forge', 9],
  ['amber_dew', 11],
  ['bloom_gallery', 13],
  ['triptych_monolith', 15],
  ['polarized_prism', 17],
  ['white_void', 19],
  ['schematic_vellum', 21],
  ['frost_monolith', 23],
  ['splintered_web', 24],
  ['astrolabe_abyss', 25],
  ['synaptic_cortex', 26],
];

/** The 15 campaign Zones in table order. The finale arena is not one of them. */
export const CAMPAIGN_ZONES: readonly CampaignZoneRow[] = ZONE_LEVELS.map(([id, level], i) => ({
  id,
  level,
  exitLevel: ZONE_LEVELS[i + 1]?.[1] ?? CAMPAIGN_XP.finalExitLevel,
}));

const rowById = new Map(CAMPAIGN_ZONES.map((row) => [row.id, row]));

/** XP one full clear of a Zone pays before the level-difference factor. */
export function zoneXpBudget(zoneId: string, campaignCleared: boolean): number {
  if (campaignCleared) return CAMPAIGN_XP.repeatBudget;
  const row = rowById.get(zoneId);
  if (!row) return 0;
  let span = 0;
  for (let level = row.level; level < row.exitLevel; level++) span += xpForLevel(level);
  return span * CAMPAIGN_XP.budgetFactor;
}

export const isCampaignZone = (zoneId: string): boolean => rowById.has(zoneId);

function clearedZoneIds(sim: Sim): ReadonlySet<string> {
  ensureDefaultSectorsRegistered();
  return new Set(listSectorModules().flatMap((mod) => mod.getHudSummary(sim).clearedZones));
}

/** How many of the 15 Zones are cleared, each counted once. */
export function clearedCampaignZones(sim: Sim): number {
  const cleared = clearedZoneIds(sim);
  return CAMPAIGN_ZONES.filter((row) => cleared.has(row.id)).length;
}

const isFinaleWon = (sim: Sim): boolean =>
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated === true;

/** True once all 15 Zones are cleared, or the finale boss is dead. */
export function isCampaignCleared(sim: Sim): boolean {
  if (isFinaleWon(sim)) return true;
  return clearedCampaignZones(sim) === CAMPAIGN_ZONES.length;
}

/** True for a cleared Zone once the campaign is cleared: every gate leads there again. */
export function isReplayableZone(sim: Sim, zoneId: string): boolean {
  if (!isCampaignZone(zoneId) || !isCampaignCleared(sim)) return false;
  // The way to the finale leads through all 15, so its victory stands for them.
  return isFinaleWon(sim) || clearedZoneIds(sim).has(zoneId);
}

/** Paid enemies of unfinished Zone runs: Zone id, then floor, then places in the floor's spawn list. */
export type PaidEnemies = Record<string, Record<string, number[]>>;

interface FloorPlan {
  /** The plan is valid while this level is loaded. */
  readonly level: Level;
  readonly zoneId: string;
  readonly floor: number;
  readonly enemyLevel: number;
  readonly campaignCleared: boolean;
  readonly xpPerWeight: number;
  readonly bossFloor: boolean;
  /** Place in the spawn list of every enemy placed when the floor was built. */
  readonly places: ReadonlyMap<Entity, number>;
  /** Elites of a replay contract: paid like the ordinary enemies they replaced. */
  readonly contractElites: ReadonlySet<Entity>;
  readonly lootMult: { readonly normal: LootMult; readonly elite: LootMult };
  readonly paid: Set<number>;
  runEnded: boolean;
}

interface SimWithCampaignXp extends SimInternal {
  campaignFloor?: FloorPlan;
  paidEnemies?: PaidEnemies;
}

/** The Zone boss spawns last, so it has a fixed place that no spawn list uses. */
const BOSS_PLACE = -1;

const rankWeight = (elite: boolean) => (elite ? XP.eliteMult : 1);

function activePlan(sim: SimInternal): FloorPlan | null {
  const plan = (sim as SimWithCampaignXp).campaignFloor;
  return plan && plan.level === sim.level ? plan : null;
}

export function campaignFloorZone(sim: SimInternal): string | undefined {
  return activePlan(sim)?.zoneId;
}

export interface CampaignFloorInput {
  readonly zoneId: string;
  readonly floor: number;
  readonly totalFloors: number;
  readonly layout: 'tenement' | 'foundry';
  /** Enemies placed with the floor, in the order of the level's spawn list. */
  readonly placed: readonly {
    readonly entity: Entity;
    readonly elite: boolean;
    readonly contractElite?: boolean | undefined;
  }[];
}

/** Plans the XP and enemy level of a campaign floor that was just built. */
export function beginCampaignFloor(sim: SimInternal, input: CampaignFloorInput): void {
  const s = sim as SimWithCampaignXp;
  const row = rowById.get(input.zoneId);
  if (!row) {
    s.campaignFloor = undefined;
    return;
  }
  const campaignCleared = isCampaignCleared(sim);
  const gear = CAMPAIGN_XP.normalGear;
  const high = CAMPAIGN_XP.highLevelGear;
  const highLevel = run(sim.world).level >= high.from;
  const normalItems = highLevel
    ? high.ordinary
    : campaignCleared || row.level >= gear.lateFromLevel
      ? gear.late
      : input.layout === 'tenement'
        ? gear.surface
        : gear.early;
  const elites = input.placed.filter((enemy) => enemy.elite).length;
  const bossFloor = input.floor >= input.totalFloors;
  let weights = bossFloor ? XP.bossMult : 0;
  for (const enemy of input.placed) weights += rankWeight(enemy.elite);
  s.campaignFloor = {
    level: sim.level,
    zoneId: input.zoneId,
    floor: input.floor,
    campaignCleared,
    bossFloor,
    enemyLevel: campaignCleared ? run(sim.world).level : row.level,
    xpPerWeight: zoneXpBudget(input.zoneId, campaignCleared) / input.totalFloors / Math.max(1, weights),
    places: new Map(input.placed.map((enemy, i) => [enemy.entity, i])),
    contractElites: new Set(input.placed.filter((enemy) => enemy.contractElite).map((enemy) => enemy.entity)),
    lootMult: {
      normal: lootMultFor(CAMPAIGN_XP.lootNormals[input.layout], input.placed.length - elites, normalItems),
      elite: lootMultFor(
        CAMPAIGN_XP.lootElites,
        elites,
        highLevel && row.level >= 13
          ? Math.min(1, high.eliteBudget / input.totalFloors / Math.max(1, elites))
          : 1,
      ),
    },
    paid: new Set(s.paidEnemies?.[input.zoneId]?.[input.floor]),
    runEnded: false,
  };
}

/** Level that enemies of the loaded campaign floor roll around; null outside campaign Zones. */
export function campaignEnemyLevel(sim: SimInternal): { level: number; followsPlayer: boolean } | null {
  const plan = activePlan(sim);
  return plan && { level: plan.enemyLevel, followsPlayer: plan.campaignCleared };
}

/** The Zone whose boss `entity` is; null for summons, other enemies and outside campaign Zones. */
export function campaignBossZone(sim: SimInternal, entity: Entity, kind: string): string | null {
  const plan = activePlan(sim);
  // The only boss body that is not placed with the floor is the Zone boss; summons have other bodies.
  return plan?.bossFloor && kind === 'understudy' && !plan.places.has(entity) ? plan.zoneId : null;
}

/**
 * Base XP of a kill on the loaded campaign floor, and marks the enemy as paid. Summons and enemies paid
 * for earlier in the same run of the Zone get 0. Null outside campaign Zones.
 */
export function payCampaignKill(
  sim: SimInternal,
  entity: Entity,
  kind: string,
  elite: boolean,
): number | null {
  const plan = activePlan(sim);
  if (!plan) return null;
  const zoneBoss = campaignBossZone(sim, entity, kind) !== null;
  const place = zoneBoss ? BOSS_PLACE : plan.places.get(entity);
  if (place === undefined || plan.paid.has(place)) return 0;
  plan.paid.add(place);
  const s = sim as SimWithCampaignXp;
  if (zoneBoss) {
    plan.runEnded = true;
    delete s.paidEnemies?.[plan.zoneId];
    endZoneRun(sim, plan.zoneId);
    const replay = activeReplay(sim);
    if (replay) finishReplay(sim, replay);
  } else if (!plan.runEnded) {
    // The sim owns these arrays. Save and restore clone them at the boundary.
    // Append once per kill instead of copying the entire history during a burst.
    s.paidEnemies ??= {};
    const zone = s.paidEnemies[plan.zoneId] ?? {};
    s.paidEnemies[plan.zoneId] = zone;
    const floor = zone[plan.floor] ?? [];
    zone[plan.floor] = floor;
    floor.push(place);
  }
  return plan.xpPerWeight * (zoneBoss ? XP.bossMult : rankWeight(elite));
}

/** Whether a kill is paid as an elite. Elites of a replay contract are not: they add danger, no reward. */
export function paysAsElite(sim: SimInternal, entity: Entity, elite: boolean): boolean {
  return elite && !activePlan(sim)?.contractElites.has(entity);
}

/** True for an enemy that already paid earlier in the same run of the Zone: it drops nothing either. */
export function isPaidEnemy(sim: SimInternal, entity: Entity): boolean {
  const plan = activePlan(sim);
  const place = plan?.places.get(entity);
  return place !== undefined && plan?.paid.has(place) === true;
}

/** Marks a broken container of the loaded floor. False when it already paid in this run of the Zone. */
export function payCampaignContainer(sim: SimInternal, place: number): boolean {
  const plan = activePlan(sim);
  return !plan || openContainer(sim, plan.zoneId, plan.floor, place);
}

/** True when a container of the loaded floor already paid in this run of the Zone. */
export function isCampaignContainerPaid(sim: SimInternal, place: number): boolean {
  const plan = activePlan(sim);
  return !!plan && isContainerOpen(sim, plan.zoneId, plan.floor, place);
}

function lootMultFor(reference: number, placed: number, items: number): LootMult {
  const sameFloor = reference / Math.max(1, placed);
  return {
    items,
    campaign: true,
    material: 1 + (sameFloor - 1) * CAMPAIGN_XP.materialPerFloor,
  };
}

/**
 * How many times the drop table one enemy is worth. Scrip, tape and redactions of a floor stay the same
 * with few enemies as with many; regular gear rolls increase in later zones. 1 for bosses, summons
 * and everything outside campaign Zones.
 */
export function campaignLootMult(sim: SimInternal, entity: Entity, elite: boolean): LootMult {
  const plan = activePlan(sim);
  if (!plan?.places.has(entity)) return NO_LOOT_MULT;
  return elite ? plan.lootMult.elite : plan.lootMult.normal;
}

/** Paid enemies for the save; undefined when there are none. */
export function paidEnemiesToSave(sim: Sim): PaidEnemies | undefined {
  const paid = (sim as SimWithCampaignXp).paidEnemies;
  return paid && Object.keys(paid).length > 0 ? structuredClone(paid) : undefined;
}

export function applyPaidEnemies(sim: Sim, paid: PaidEnemies | undefined): void {
  (sim as SimWithCampaignXp).paidEnemies = paid ? structuredClone(paid) : undefined;
}

export function campaignSector(sim: SimInternal) {
  const zone = activePlan(sim)?.zoneId ?? sim.level.zoneId;
  const index = CAMPAIGN_ZONES.findIndex((row) => row.id === zone);
  return index < 0 ? undefined : 1 + Math.floor(index / 3);
}
