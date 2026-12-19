/**
 * Pure headless Outpost-04 Hub-to-Sector 01 Extraction & Death Loop (`src/sim/loop/hubLoop.ts`).
 *
 * Zero Three.js, zero DOM, zero unseeded randomness or wall-clock reads, 100% deterministic:
 *  - Lifecycle state machine: `hub -> deployed (wing 1..5) -> extracted | dead -> hub`.
 *  - Strict 5-wing Sector 01 progression (`Entry Airlock` -> `Drainage Spine` ->
 *    `Industrial Junction` -> `Sump Chambers` -> `Boss Vault`).
 *  - Successful boss extraction: transfers run haul (items, scrip, contraband) to Outpost-04
 *    hub storage, increments `runsCompleted`, marks boss defeated, updates `fastestExtractionTicks`,
 *    advances `unlockedWings` / telemetry wall / debrief triggers, scales vendor restocks, and
 *    updates Act I Ink narrative state.
 *  - Player death: applies deterministic 20% scrip penalty (clamped `>= 0`), increments `deaths`,
 *    resets active sector progress while keeping hub vendor inventory intact, clears residual
 *    ailments, sets the death-countermeasure trigger flag, and returns to Outpost-04 med-bay.
 */
import { priceOf, restock, type StockShape } from '../economy';
import {
  AILMENT_KINDS,
  type AilmentKind,
  createEmptyStash,
  STASH_SLOTS_PER_TAB,
  STASH_TABS,
  type StashItem,
  type StashState,
} from '../economy/stash';
import { generateItem } from '../items';
import { INVENTORY_CAPACITY, type InventoryState, type Item, type Tier } from '../items/types';
import {
  aggregateTelemetryWall,
  computeStagingEvolution,
  createDebriefTracker,
  type DebriefTrackerState,
  type HubTelemetryWall,
  recordExtractionRun,
  SECTOR_01_TOTAL_WINGS,
  SECTOR_01_WING_IDS,
  type Sector01WingId,
  type StagingEvolutionState,
  syncDebriefsFromProgress,
} from '../npc/hubProgression';
import { createRng, deriveSeed } from '../rng';
import { STEP } from '../sim';
import { STIM, TRAVEL } from '../tuning';

export const HUB_LOOP_PHASES = ['hub', 'deployed', 'extracted', 'dead'] as const;
export type HubLoopPhase = (typeof HUB_LOOP_PHASES)[number];

export type Sector01WingNumber = 1 | 2 | 3 | 4 | 5;

export interface Sector01WingDescriptor {
  readonly wing: Sector01WingNumber;
  readonly wingId: Sector01WingId;
  readonly name: string;
}

const DEFAULT_WING_DESCRIPTOR: Sector01WingDescriptor = Object.freeze({
  wing: 1,
  wingId: SECTOR_01_WING_IDS[0],
  name: 'Entry Airlock',
});

export const SECTOR_01_WINGS: readonly Sector01WingDescriptor[] = Object.freeze([
  DEFAULT_WING_DESCRIPTOR,
  Object.freeze({ wing: 2, wingId: SECTOR_01_WING_IDS[1], name: 'Drainage Spine' }),
  Object.freeze({ wing: 3, wingId: SECTOR_01_WING_IDS[2], name: 'Industrial Junction' }),
  Object.freeze({ wing: 4, wingId: SECTOR_01_WING_IDS[3], name: 'Sump Chambers' }),
  Object.freeze({ wing: 5, wingId: SECTOR_01_WING_IDS[4], name: 'Boss Vault' }),
]);

export const HUB_LOOP_CONSTANTS = Object.freeze({
  fixedStepS: STEP,
  deathScripPenaltyRate: TRAVEL.respawnScripLoss,
  defaultPlayerMaxHp: 100,
  totalWings: SECTOR_01_TOTAL_WINGS,
});

export interface ContrabandEntry {
  readonly id: string;
  readonly label: string;
  readonly quantity: number;
  readonly scripValue: number;
}

export interface ContrabandInput {
  readonly id: string;
  readonly label?: string;
  readonly quantity?: number;
  readonly scripValue?: number;
}

export interface ActiveSectorRun {
  runNumber: number;
  startTick: number;
  elapsedTicks: number;
  currentWing: Sector01WingNumber;
  highestWing: Sector01WingNumber;
  clearedWings: Sector01WingNumber[];
  bossDefeated: boolean;
  exitPortalReached: boolean;
  raresNeutralized: number;
  runScripCollected: number;
  haulItems: StashItem[];
  contraband: ContrabandEntry[];
}

export interface HubStorageState {
  scrip: number;
  stash: StashState;
  overflowItems: StashItem[];
  contraband: ContrabandEntry[];
}

export interface Act1NarrativeState {
  sector01Completed: boolean;
  bossDefeated: boolean;
  completedRuns: number;
  deathCount: number;
  storyNode: string;
  inkFlags: {
    sector_01_completed: boolean;
    sector_01_boss_defeated: boolean;
    outpost_debrief_pending: boolean;
    death_countermeasure_active: boolean;
  };
}

export interface ExtractionSummary {
  readonly runNumber: number;
  readonly extractionTicks: number;
  readonly fastestExtractionTicks: number;
  readonly scripTransferred: number;
  readonly itemsTransferred: number;
  readonly stashedItemIds: readonly number[];
  readonly overflowItemIds: readonly number[];
  readonly contrabandTransferred: number;
  readonly runsCompleted: number;
  readonly vendorRestockLevel: number;
  readonly vendorMaxTier: Tier;
}

export interface DeathPenaltySummary {
  readonly runNumber: number;
  readonly wingAtDeath: Sector01WingNumber;
  readonly scripBefore: number;
  readonly scripPenalty: number;
  readonly scripAfter: number;
  readonly deaths: number;
  readonly ailmentsCleared: readonly AilmentKind[];
  readonly countermeasureTriggered: true;
}

export interface HubLoopState {
  seed: number;
  tick: number;
  phase: HubLoopPhase;
  location: 'outpost_04' | 'sector_01';
  spawnZone: 'gate' | 'med_bay' | 'entry_airlock';
  carriedScrip: number;
  runsStarted: number;
  runsCompleted: number;
  deaths: number;
  bossDefeated: boolean;
  fastestExtractionTicks: number | null;
  unlockedWings: Sector01WingNumber;
  deathCountermeasureTriggered: boolean;
  playerMaxHp: number;
  playerHp: number;
  ailments: Record<AilmentKind, number>;
  stims: number;
  activeRun: ActiveSectorRun | null;
  hubStorage: HubStorageState;
  vendorStock: StockShape;
  vendorRestockLevel: number;
  vendorMaxTier: Tier;
  vendorRefreshCount: number;
  debriefs: DebriefTrackerState;
  telemetryWall: HubTelemetryWall;
  staging: StagingEvolutionState;
  narrative: Act1NarrativeState;
  lastExtraction: ExtractionSummary | null;
  lastDeath: DeathPenaltySummary | null;
}

export interface CreateHubLoopOptions {
  readonly seed?: number;
  readonly initialScrip?: number;
  readonly initialHubScrip?: number;
  readonly playerMaxHp?: number;
  readonly initialKnow?: number;
}

export type HubLoopActionResult<T = undefined> = T extends undefined
  ? { readonly ok: true } | { readonly ok: false; readonly reason: string }
  : ({ readonly ok: true } & T) | { readonly ok: false; readonly reason: string };

function emptyInventoryStub(): InventoryState {
  return {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: STIM.minAfterHub,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    nextId: 1,
  };
}

function emptyAilments(): Record<AilmentKind, number> {
  return { burn: 0, poison: 0, shock: 0 };
}

function clearResidualAilments(ailments: Record<AilmentKind, number>): AilmentKind[] {
  const cleared: AilmentKind[] = [];
  for (const kind of AILMENT_KINDS) {
    if (ailments[kind] > 0) {
      cleared.push(kind);
    }
    ailments[kind] = 0;
  }
  return cleared;
}

function maxStockTier(stock: StockShape): Tier {
  let best: Tier = 1;
  for (const entry of [...stock.merchant, ...stock.gaffer, ...stock.supervisor]) {
    if (entry.item.tier > best) best = entry.item.tier;
  }
  return best;
}

function refreshVendorStock(state: HubLoopState, opts: { bossRewardTier?: Tier } = {}): void {
  state.vendorRefreshCount += 1;
  const rng = createRng(deriveSeed(state.seed, `hub-loop-vendor:${state.vendorRefreshCount}`));
  const invStub = emptyInventoryStub();
  restock(rng, state.vendorStock, invStub, {
    level: state.vendorRestockLevel,
    deaths: state.deaths,
  });

  const rewardTier = opts.bossRewardTier;
  if (rewardTier && rewardTier > 1) {
    const hasHighTierMerchant = state.vendorStock.merchant.some((e) => e.item.tier >= rewardTier);
    if (!hasHighTierMerchant) {
      const nextStockId = (state.vendorStock.lowestId ?? 0) - 1;
      state.vendorStock.lowestId = nextStockId;
      const bonusItem = generateItem(
        rng,
        { nextId: nextStockId },
        { level: state.vendorRestockLevel, tier: rewardTier },
      );
      state.vendorStock.merchant.push({
        item: bonusItem,
        price: priceOf(bonusItem),
        currency: 'scrip',
      });
    }
  }

  state.vendorMaxTier = maxStockTier(state.vendorStock);
}

function cloneContraband(entry: ContrabandEntry): ContrabandEntry {
  return {
    id: entry.id,
    label: entry.label,
    quantity: entry.quantity,
    scripValue: entry.scripValue,
  };
}

function mergeContraband(target: ContrabandEntry[], additions: readonly ContrabandEntry[]): number {
  let totalAdded = 0;
  for (const add of additions) {
    if (add.quantity <= 0) continue;
    totalAdded += add.quantity;
    const idx = target.findIndex((c) => c.id === add.id);
    const prev = idx >= 0 ? target[idx] : undefined;
    if (prev) {
      target[idx] = {
        id: prev.id,
        label: prev.label,
        quantity: prev.quantity + add.quantity,
        scripValue: Math.max(prev.scripValue, add.scripValue),
      };
    } else {
      target.push(cloneContraband(add));
    }
  }
  return totalAdded;
}

function depositItemIntoHubStash(stash: StashState, overflow: StashItem[], item: StashItem): boolean {
  const cloned = structuredClone(item);
  const tabOrder: number[] = [stash.activeTab];
  for (let t = 0; t < STASH_TABS; t++) {
    if (!tabOrder.includes(t)) tabOrder.push(t);
  }
  for (const t of tabOrder) {
    const slots = stash.tabs[t];
    if (!slots) continue;
    for (let s = 0; s < STASH_SLOTS_PER_TAB; s++) {
      if (slots[s] === null) {
        slots[s] = cloned;
        return true;
      }
    }
  }
  overflow.push(cloned);
  return false;
}

function wingDescriptor(wing: Sector01WingNumber): Sector01WingDescriptor {
  return SECTOR_01_WINGS[wing - 1] ?? DEFAULT_WING_DESCRIPTOR;
}

function wingIdForNumber(wing: Sector01WingNumber): Sector01WingId {
  return wingDescriptor(wing).wingId;
}

function computeLoopKnow(state: HubLoopState): number {
  return Math.min(100, state.deaths * 2 + state.runsCompleted * 5);
}

/**
 * Creates a fresh deterministic Outpost-04 Hub-to-Sector loop state initialized at Outpost-04.
 */
export function createHubLoop(opts: CreateHubLoopOptions = {}): HubLoopState {
  const seed = (opts.seed ?? 1) | 0;
  const playerMaxHp = Math.max(1, Math.floor(opts.playerMaxHp ?? HUB_LOOP_CONSTANTS.defaultPlayerMaxHp));
  const initialScrip = Math.max(0, Math.floor(opts.initialScrip ?? 0));
  const initialHubScrip = Math.max(0, Math.floor(opts.initialHubScrip ?? 0));

  const state: HubLoopState = {
    seed,
    tick: 0,
    phase: 'hub',
    location: 'outpost_04',
    spawnZone: 'gate',
    carriedScrip: initialScrip,
    runsStarted: 0,
    runsCompleted: 0,
    deaths: 0,
    bossDefeated: false,
    fastestExtractionTicks: null,
    unlockedWings: 1,
    deathCountermeasureTriggered: false,
    playerMaxHp,
    playerHp: playerMaxHp,
    ailments: emptyAilments(),
    stims: Math.min(INVENTORY_CAPACITY, STIM.minAfterHub),
    activeRun: null,
    hubStorage: {
      scrip: initialHubScrip,
      stash: createEmptyStash(),
      overflowItems: [],
      contraband: [],
    },
    vendorStock: {
      merchant: [],
      gaffer: [],
      supervisor: [],
      gamblePrice: 60,
      stimPrice: 25,
    },
    vendorRestockLevel: 1,
    vendorMaxTier: 1,
    vendorRefreshCount: 0,
    debriefs: createDebriefTracker(),
    telemetryWall: aggregateTelemetryWall({}),
    staging: computeStagingEvolution({ deaths: 0, runs: 0, know: opts.initialKnow ?? 0 }),
    narrative: {
      sector01Completed: false,
      bossDefeated: false,
      completedRuns: 0,
      deathCount: 0,
      storyNode: 'act1.outpost_gate',
      inkFlags: {
        sector_01_completed: false,
        sector_01_boss_defeated: false,
        outpost_debrief_pending: false,
        death_countermeasure_active: false,
      },
    },
    lastExtraction: null,
    lastDeath: null,
  };

  refreshVendorStock(state);
  return state;
}

export interface DeployOptions {
  readonly atGate?: boolean;
  readonly startingScrip?: number;
}

/**
 * Deploys K-04 from Outpost-04 Gate into Sector 01 (`Entry Airlock`, Wing 1).
 */
export function deployToSector01(
  state: HubLoopState,
  opts: DeployOptions = {},
): HubLoopActionResult<{ readonly runNumber: number; readonly wing: Sector01WingNumber }> {
  if (state.phase !== 'hub') {
    return { ok: false, reason: 'not_in_hub' };
  }
  if (opts.atGate === false) {
    return { ok: false, reason: 'not_at_gate' };
  }
  if (opts.startingScrip !== undefined) {
    state.carriedScrip += Math.max(0, Math.floor(opts.startingScrip));
  }

  state.runsStarted += 1;
  state.phase = 'deployed';
  state.location = 'sector_01';
  state.spawnZone = 'entry_airlock';
  state.playerHp = state.playerMaxHp;
  state.ailments = emptyAilments();

  state.activeRun = {
    runNumber: state.runsStarted,
    startTick: state.tick,
    elapsedTicks: 0,
    currentWing: 1,
    highestWing: 1,
    clearedWings: [],
    bossDefeated: false,
    exitPortalReached: false,
    raresNeutralized: 0,
    runScripCollected: 0,
    haulItems: [],
    contraband: [],
  };

  return { ok: true, runNumber: state.runsStarted, wing: 1 };
}

/**
 * Advances deterministic simulation ticks for the loop and active run (`1/60 s` per tick).
 */
export function stepHubLoop(state: HubLoopState, ticks = 1): void {
  const safeTicks = Math.max(0, Math.floor(ticks));
  if (safeTicks === 0) return;
  state.tick += safeTicks;
  if (state.phase === 'deployed' && state.activeRun) {
    state.activeRun.elapsedTicks += safeTicks;
  }
}

/**
 * Marks the current wing cleared and advances strictly to the next Sector 01 wing (`1 -> 2 -> 3 -> 4 -> 5`).
 */
export function advanceSectorWing(state: HubLoopState): HubLoopActionResult<{
  readonly previousWing: Sector01WingNumber;
  readonly currentWing: Sector01WingNumber;
}> {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  const run = state.activeRun;
  const previousWing = run.currentWing;
  if (!run.clearedWings.includes(previousWing)) {
    run.clearedWings.push(previousWing);
  }
  if (previousWing >= 5) {
    return { ok: false, reason: 'already_at_boss_vault' };
  }
  const nextWing = (previousWing + 1) as Sector01WingNumber;
  run.currentWing = nextWing;
  if (nextWing > run.highestWing) run.highestWing = nextWing;
  if (nextWing > state.unlockedWings) state.unlockedWings = nextWing;

  return { ok: true, previousWing, currentWing: nextWing };
}

export interface RunHaulInput {
  readonly scrip?: number;
  readonly items?: readonly Item[];
  readonly contraband?: readonly (ContrabandInput | string)[];
  readonly raresNeutralized?: number;
}

/**
 * Collects scrip, salvage items, contraband, and rare neutralizations into the active run haul.
 */
export function collectRunHaul(state: HubLoopState, haul: RunHaulInput): HubLoopActionResult {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  const run = state.activeRun;

  if (haul.scrip !== undefined && Number.isFinite(haul.scrip)) {
    const gained = Math.max(0, Math.floor(haul.scrip));
    state.carriedScrip += gained;
    run.runScripCollected += gained;
  }

  if (haul.items && haul.items.length > 0) {
    for (const item of haul.items) {
      run.haulItems.push(structuredClone(item));
    }
  }

  if (haul.contraband && haul.contraband.length > 0) {
    const normalized: ContrabandEntry[] = haul.contraband.map((entry) => {
      if (typeof entry === 'string') {
        return { id: entry, label: entry, quantity: 1, scripValue: 0 };
      }
      return {
        id: entry.id,
        label: entry.label ?? entry.id,
        quantity: Math.max(1, Math.floor(entry.quantity ?? 1)),
        scripValue: Math.max(0, Math.floor(entry.scripValue ?? 0)),
      };
    });
    mergeContraband(run.contraband, normalized);
  }

  if (haul.raresNeutralized !== undefined && Number.isFinite(haul.raresNeutralized)) {
    run.raresNeutralized += Math.max(0, Math.floor(haul.raresNeutralized));
  }

  return { ok: true };
}

/**
 * Accumulates environmental/combat ailment buildup on the deployed player.
 */
export function applyRunAilment(
  state: HubLoopState,
  kind: AilmentKind,
  amount: number,
): HubLoopActionResult<{ readonly level: number }> {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  state.ailments[kind] += safeAmount;
  return { ok: true, level: state.ailments[kind] };
}

/**
 * Records defeat of the Sector 01 Boss inside `Boss Vault` (Wing 5).
 */
export function defeatSector01Boss(state: HubLoopState): HubLoopActionResult {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  if (state.activeRun.currentWing !== 5) {
    return { ok: false, reason: 'boss_not_in_current_wing' };
  }
  state.activeRun.bossDefeated = true;
  if (!state.activeRun.clearedWings.includes(5)) {
    state.activeRun.clearedWings.push(5);
  }
  return { ok: true };
}

/**
 * Marks that K-04 has reached the `Boss Vault` exit portal after defeating the boss.
 */
export function reachBossVaultExit(state: HubLoopState): HubLoopActionResult {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  if (state.activeRun.currentWing !== 5) {
    return { ok: false, reason: 'not_in_boss_vault' };
  }
  if (!state.activeRun.bossDefeated) {
    return { ok: false, reason: 'boss_not_defeated' };
  }
  state.activeRun.exitPortalReached = true;
  return { ok: true };
}

export interface ExtractOptions {
  readonly atExitPortal?: boolean;
  readonly returnToHub?: boolean;
}

/**
 * Executes successful Sector 01 Boss Vault extraction (`deployed -> extracted`, and optionally `-> hub`).
 */
export function extractFromSector01(
  state: HubLoopState,
  opts: ExtractOptions = {},
): HubLoopActionResult<{ readonly summary: ExtractionSummary }> {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  const run = state.activeRun;
  if (run.currentWing !== 5) {
    return { ok: false, reason: 'not_in_boss_vault' };
  }
  if (!run.bossDefeated) {
    return { ok: false, reason: 'boss_not_defeated' };
  }
  if (opts.atExitPortal === true) {
    run.exitPortalReached = true;
  }
  if (!run.exitPortalReached) {
    return { ok: false, reason: 'exit_portal_not_reached' };
  }

  // 1. Transfer scrip, salvage items, and contraband to Outpost-04 hub storage.
  const scripTransferred = Math.max(0, Math.floor(state.carriedScrip));
  state.hubStorage.scrip += scripTransferred;
  state.carriedScrip = 0;

  const stashedItemIds: number[] = [];
  const overflowItemIds: number[] = [];
  for (const item of run.haulItems) {
    const stored = depositItemIntoHubStash(state.hubStorage.stash, state.hubStorage.overflowItems, item);
    if (stored) {
      stashedItemIds.push(item.id);
    } else {
      overflowItemIds.push(item.id);
    }
  }
  const itemsTransferred = run.haulItems.length;
  const contrabandTransferred = mergeContraband(state.hubStorage.contraband, run.contraband);

  // 2. Advance run completion counters, boss record, and fastest extraction ticks.
  state.runsCompleted += 1;
  state.bossDefeated = true;
  const extractionTicks = Math.max(0, Math.floor(run.elapsedTicks));
  state.fastestExtractionTicks =
    state.fastestExtractionTicks === null
      ? extractionTicks
      : Math.min(state.fastestExtractionTicks, extractionTicks);
  state.unlockedWings = SECTOR_01_TOTAL_WINGS;

  // 3. Advance telemetry wall, operator debrief beacons, and environmental evolution.
  const clearedIds = run.clearedWings.map((w) => wingIdForNumber(w));
  const mergedWingIds = Array.from(
    new Set<Sector01WingId>([
      ...(state.telemetryWall.clearedWingIds ?? []),
      ...clearedIds,
      'wing_05_capstone',
    ]),
  );
  state.telemetryWall = aggregateTelemetryWall({
    clearedWingIds: mergedWingIds,
    raresNeutralized: state.telemetryWall.raresNeutralized + run.raresNeutralized,
    bossDefeated: true,
    fastestExtractionTicks: state.fastestExtractionTicks,
  });
  // Also record extraction run delta cleanly if not yet marked.
  state.telemetryWall = recordExtractionRun(state.telemetryWall, {
    clearedWingId: 'wing_05_capstone',
    raresNeutralizedDelta: 0,
    bossDefeated: true,
    extractionTicks,
  });

  const know = computeLoopKnow(state);
  state.debriefs = syncDebriefsFromProgress(state.debriefs, {
    runs: state.runsCompleted,
    deaths: state.deaths,
    know,
    wingsCleared: state.telemetryWall.wingsCleared,
    bossDefeated: true,
    unlockedByOperator: {
      pell: [`sector_01_extraction_run_${state.runsCompleted}`],
      solis: ['sector_01_boss_telemetry'],
      kroll: ['sector_01_vault_archive'],
    },
  });
  state.staging = computeStagingEvolution({
    deaths: state.deaths,
    runs: state.runsCompleted,
    know,
  });

  // 4. Scale & refresh hub vendor stock with higher level and higher tier items.
  state.vendorRestockLevel = Math.max(
    state.vendorRestockLevel + 1,
    Math.round(TRAVEL.restockBase + TRAVEL.restockPerSector * state.runsCompleted + 1),
  );
  const bossRewardTier = Math.min(5, 2 + state.runsCompleted) as Tier;
  refreshVendorStock(state, { bossRewardTier });

  // 5. Register Sector 01 completion in Act I Ink narrative state.
  state.narrative = {
    sector01Completed: true,
    bossDefeated: true,
    completedRuns: state.runsCompleted,
    deathCount: state.deaths,
    storyNode: 'act1.sector01_extracted',
    inkFlags: {
      sector_01_completed: true,
      sector_01_boss_defeated: true,
      outpost_debrief_pending: true,
      death_countermeasure_active: state.deathCountermeasureTriggered,
    },
  };

  // Clear residual ailments on extraction.
  clearResidualAilments(state.ailments);
  state.playerHp = state.playerMaxHp;

  const summary: ExtractionSummary = Object.freeze({
    runNumber: run.runNumber,
    extractionTicks,
    fastestExtractionTicks: state.fastestExtractionTicks,
    scripTransferred,
    itemsTransferred,
    stashedItemIds: Object.freeze(stashedItemIds),
    overflowItemIds: Object.freeze(overflowItemIds),
    contrabandTransferred,
    runsCompleted: state.runsCompleted,
    vendorRestockLevel: state.vendorRestockLevel,
    vendorMaxTier: state.vendorMaxTier,
  });
  state.lastExtraction = summary;
  state.phase = 'extracted';

  if (opts.returnToHub) {
    returnToHub(state);
  }

  return { ok: true, summary };
}

/**
 * Applies damage to the player during a deployed run, transitioning to `'dead'` when HP reaches `0`.
 */
export function applyPlayerDamage(
  state: HubLoopState,
  damage: number,
): HubLoopActionResult<{ readonly playerHp: number; readonly isDead: boolean }> {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  const safeDamage = Number.isFinite(damage) ? Math.max(0, damage) : 0;
  state.playerHp = Math.max(0, state.playerHp - safeDamage);
  const isDead = state.playerHp <= 0;
  if (isDead) {
    state.playerHp = 0;
    state.phase = 'dead';
  }
  return { ok: true, playerHp: state.playerHp, isDead };
}

/**
 * Transitions a deployed run directly to `'dead'` (e.g. lethal hazard or combat defeat).
 */
export function triggerPlayerDeath(state: HubLoopState): HubLoopActionResult {
  if (state.phase !== 'deployed' || !state.activeRun) {
    return { ok: false, reason: 'not_deployed' };
  }
  state.playerHp = 0;
  state.phase = 'dead';
  return { ok: true };
}

/**
 * Computes the deterministic 20% death scrip penalty, clamped `>= 0`.
 */
export function computeDeathScripPenalty(carriedScrip: number): {
  readonly scripBefore: number;
  readonly scripPenalty: number;
  readonly scripAfter: number;
} {
  const scripBefore = Number.isFinite(carriedScrip) ? Math.max(0, Math.floor(carriedScrip)) : 0;
  const scripPenalty = Math.floor(scripBefore * HUB_LOOP_CONSTANTS.deathScripPenaltyRate);
  const scripAfter = Math.max(0, scripBefore - scripPenalty);
  return { scripBefore, scripPenalty, scripAfter };
}

/**
 * Completes the return to Outpost-04 from either `'extracted'` (at Gate) or `'dead'` (at Med-Bay).
 * On death: applies 20% scrip penalty (clamped `>= 0`), increments `deaths`, clears residual
 * ailments, sets `deathCountermeasureTriggered`, resets active sector progress, and preserves
 * hub vendor inventory intact.
 */
export function returnToHub(state: HubLoopState): HubLoopActionResult<{
  readonly fromPhase: 'extracted' | 'dead';
  readonly spawnZone: 'gate' | 'med_bay';
  readonly deathSummary: DeathPenaltySummary | null;
}> {
  if (state.phase !== 'extracted' && state.phase !== 'dead') {
    return { ok: false, reason: 'not_awaiting_hub_return' };
  }

  const fromPhase = state.phase;
  const clearedAilments = clearResidualAilments(state.ailments);
  state.playerHp = state.playerMaxHp;
  state.stims = Math.max(state.stims, STIM.minAfterHub);

  if (fromPhase === 'extracted') {
    state.activeRun = null;
    state.phase = 'hub';
    state.location = 'outpost_04';
    state.spawnZone = 'gate';
    return { ok: true, fromPhase, spawnZone: 'gate', deathSummary: null };
  }

  // Death resolution -> Outpost-04 med-bay
  const runNumber = state.activeRun?.runNumber ?? state.runsStarted;
  const wingAtDeath: Sector01WingNumber = state.activeRun?.currentWing ?? 1;
  const { scripBefore, scripPenalty, scripAfter } = computeDeathScripPenalty(state.carriedScrip);

  state.carriedScrip = scripAfter;
  state.deaths += 1;
  state.deathCountermeasureTriggered = true;

  // Reset active sector run progress; keep hub vendor inventory & banked hub storage intact.
  state.activeRun = null;

  const know = computeLoopKnow(state);
  state.debriefs = syncDebriefsFromProgress(state.debriefs, {
    runs: state.runsCompleted,
    deaths: state.deaths,
    know,
    wingsCleared: state.telemetryWall.wingsCleared,
    bossDefeated: state.bossDefeated,
  });
  state.staging = computeStagingEvolution({
    deaths: state.deaths,
    runs: state.runsCompleted,
    know,
  });

  state.narrative = {
    ...state.narrative,
    deathCount: state.deaths,
    storyNode: 'act1.outpost_medbay_recovery',
    inkFlags: {
      ...state.narrative.inkFlags,
      death_countermeasure_active: true,
    },
  };

  const deathSummary: DeathPenaltySummary = Object.freeze({
    runNumber,
    wingAtDeath,
    scripBefore,
    scripPenalty,
    scripAfter,
    deaths: state.deaths,
    ailmentsCleared: Object.freeze(clearedAilments),
    countermeasureTriggered: true,
  });

  state.lastDeath = deathSummary;
  state.phase = 'hub';
  state.location = 'outpost_04';
  state.spawnZone = 'med_bay';

  return { ok: true, fromPhase, spawnZone: 'med_bay', deathSummary };
}

/**
 * Convenience helper resolving a lethal death and immediate Outpost-04 med-bay respawn in one step.
 */
export function resolvePlayerDeath(
  state: HubLoopState,
): HubLoopActionResult<{ readonly summary: DeathPenaltySummary }> {
  if (state.phase === 'deployed') {
    const killed = triggerPlayerDeath(state);
    if (!killed.ok) return killed;
  } else if (state.phase !== 'dead') {
    return { ok: false, reason: 'not_deployed_or_dead' };
  }

  const returned = returnToHub(state);
  if (!returned.ok || !returned.deathSummary) {
    return { ok: false, reason: returned.ok ? 'missing_death_summary' : returned.reason };
  }
  return { ok: true, summary: returned.deathSummary };
}

export interface HubLoopSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly phase: HubLoopPhase;
  readonly location: 'outpost_04' | 'sector_01';
  readonly spawnZone: 'gate' | 'med_bay' | 'entry_airlock';
  readonly carriedScrip: number;
  readonly runsStarted: number;
  readonly runsCompleted: number;
  readonly deaths: number;
  readonly bossDefeated: boolean;
  readonly fastestExtractionTicks: number | null;
  readonly unlockedWings: Sector01WingNumber;
  readonly deathCountermeasureTriggered: boolean;
  readonly playerHp: number;
  readonly playerMaxHp: number;
  readonly ailments: Readonly<Record<AilmentKind, number>>;
  readonly stims: number;
  readonly activeRun: Readonly<{
    runNumber: number;
    startTick: number;
    elapsedTicks: number;
    currentWing: Sector01WingNumber;
    currentWingName: string;
    highestWing: Sector01WingNumber;
    clearedWings: readonly Sector01WingNumber[];
    bossDefeated: boolean;
    exitPortalReached: boolean;
    raresNeutralized: number;
    runScripCollected: number;
    haulItemIds: readonly number[];
    contrabandCount: number;
  }> | null;
  readonly hubStorage: Readonly<{
    scrip: number;
    stashedItemIds: readonly number[];
    overflowItemIds: readonly number[];
    contraband: readonly ContrabandEntry[];
  }>;
  readonly vendor: Readonly<{
    restockLevel: number;
    maxTier: Tier;
    refreshCount: number;
    merchantCount: number;
    gafferCount: number;
    supervisorCount: number;
    merchantItemIds: readonly number[];
  }>;
  readonly narrative: Readonly<Act1NarrativeState>;
  readonly telemetryWall: Readonly<HubTelemetryWall>;
  readonly staging: Readonly<StagingEvolutionState>;
  readonly lastExtraction: ExtractionSummary | null;
  readonly lastDeath: DeathPenaltySummary | null;
}

/**
 * Produces a deeply frozen, timestamp-free snapshot of the Hub-to-Sector loop state.
 */
export function snapshotHubLoop(state: HubLoopState): HubLoopSnapshot {
  const stashedItemIds: number[] = [];
  for (const tab of state.hubStorage.stash.tabs) {
    for (const slot of tab) {
      if (slot) stashedItemIds.push(slot.id);
    }
  }

  return Object.freeze({
    seed: state.seed,
    tick: state.tick,
    phase: state.phase,
    location: state.location,
    spawnZone: state.spawnZone,
    carriedScrip: state.carriedScrip,
    runsStarted: state.runsStarted,
    runsCompleted: state.runsCompleted,
    deaths: state.deaths,
    bossDefeated: state.bossDefeated,
    fastestExtractionTicks: state.fastestExtractionTicks,
    unlockedWings: state.unlockedWings,
    deathCountermeasureTriggered: state.deathCountermeasureTriggered,
    playerHp: state.playerHp,
    playerMaxHp: state.playerMaxHp,
    ailments: Object.freeze({ ...state.ailments }),
    stims: state.stims,
    activeRun: state.activeRun
      ? Object.freeze({
          runNumber: state.activeRun.runNumber,
          startTick: state.activeRun.startTick,
          elapsedTicks: state.activeRun.elapsedTicks,
          currentWing: state.activeRun.currentWing,
          currentWingName: wingDescriptor(state.activeRun.currentWing).name,
          highestWing: state.activeRun.highestWing,
          clearedWings: Object.freeze([...state.activeRun.clearedWings]),
          bossDefeated: state.activeRun.bossDefeated,
          exitPortalReached: state.activeRun.exitPortalReached,
          raresNeutralized: state.activeRun.raresNeutralized,
          runScripCollected: state.activeRun.runScripCollected,
          haulItemIds: Object.freeze(state.activeRun.haulItems.map((i) => i.id)),
          contrabandCount: state.activeRun.contraband.reduce((acc, c) => acc + c.quantity, 0),
        })
      : null,
    hubStorage: Object.freeze({
      scrip: state.hubStorage.scrip,
      stashedItemIds: Object.freeze(stashedItemIds),
      overflowItemIds: Object.freeze(state.hubStorage.overflowItems.map((i) => i.id)),
      contraband: Object.freeze(state.hubStorage.contraband.map((c) => Object.freeze(cloneContraband(c)))),
    }),
    vendor: Object.freeze({
      restockLevel: state.vendorRestockLevel,
      maxTier: state.vendorMaxTier,
      refreshCount: state.vendorRefreshCount,
      merchantCount: state.vendorStock.merchant.length,
      gafferCount: state.vendorStock.gaffer.length,
      supervisorCount: state.vendorStock.supervisor.length,
      merchantItemIds: Object.freeze(state.vendorStock.merchant.map((e) => e.item.id)),
    }),
    narrative: Object.freeze({
      ...state.narrative,
      inkFlags: Object.freeze({ ...state.narrative.inkFlags }),
    }),
    telemetryWall: state.telemetryWall,
    staging: state.staging,
    lastExtraction: state.lastExtraction,
    lastDeath: state.lastDeath,
  });
}
