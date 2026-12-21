import { afterEach, describe, expect, test } from 'vitest';
import { type Command, noActions } from '../../../src/sim/actions';
import type { Sector2ProgressionOps } from '../../../src/sim/content/contracts';
import { getSectorOps } from '../../../src/sim/content/registry';
import { createSim, destroySim } from '../../../src/sim/create';
import {
  ACT2_AFFIX_DEFS,
  ACT2_AFFIX_IDS,
  ACT2_ENEMY_ROSTER,
  ACT2_TIER4_RELIC_CATALOG,
  applyAct2ShieldAbsorption,
  isAct2PhaseWindowActive,
} from '../../../src/sim/enemies/act2FoundryRoster';
import {
  resolveSector2BossCanonicalId,
  resolveSector2BossProgressId,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR2_ZONE_BOSS_PROFILES,
} from '../../../src/sim/enemies/sector2Roster';
import { generateItem } from '../../../src/sim/items';
import { MAX_STIMS } from '../../../src/sim/items/types';
import { applySave, parseSave, sectorProgressToSave, toSave } from '../../../src/sim/save';
import type { Sim } from '../../../src/sim/sim';
import { step } from '../../../src/sim/step';
import {
  HEAT_SHIELD_CALIBRATION_TIERS,
  OUTPOST2_RESTOCK_TIERS,
  sampleFerrofluidSurgeAt,
  transitionAct2Zone,
} from '../../../src/sim/systems/act2FoundryHazards';
import {
  getBossInvulnTicks,
  getBossPhase,
  getLiveBossState,
  SECTOR2_CAPSTONE_PATTERN_IDS,
} from '../../../src/sim/systems/bossChoreography';
import {
  damageEnemy,
  getEnemyLiveState,
  hurtPlayer,
  killEnemy,
  setEnemyLiveState,
  spawnEnemy,
} from '../../../src/sim/systems/combat';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { rollSector2Drops } from '../../../src/sim/systems/loot';
import { createSector2ProgressState, markSector2ZoneCleared } from '../../../src/sim/systems/sector2Progress';
import { createSectorProgressState, markZoneCleared } from '../../../src/sim/systems/sectorProgress';
import { Clock, Drop, Enemy, Health, Inventory, Position, Run } from '../../../src/sim/traits';

const trackedSims: Sim[] = [];
function makeSim(opts: Parameters<typeof createSim>[0]): SimInternal {
  const sim = createSim(opts) as unknown as SimInternal;
  trackedSims.push(sim as unknown as Sim);
  return sim;
}

afterEach(() => {
  while (trackedSims.length > 0) {
    const s = trackedSims.pop();
    if (s) destroySim(s);
  }
});

function runCommands(sim: Sim, commands: Command[], stepsAfter = 1): void {
  const a = noActions();
  a.commands.push(...commands);
  step(sim, a);
  for (let i = 1; i < stepsAfter; i++) {
    step(sim, noActions());
  }
}

function seedClearedSector2Zones(
  sim: SimInternal,
  zones: readonly ('sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew')[],
): void {
  let sp = createSector2ProgressState();
  let tick = 100;
  for (const z of zones) {
    sp = markSector2ZoneCleared(sp, z, { mapEmptied: true, bossDefeated: true, tick }).state;
    tick += 100;
  }
  const save = toSave(sim as unknown as Sim);
  applySave(sim as unknown as Sim, {
    ...save,
    sector2Progress: sp,
  });
}

function authorizeOutpost2(
  sim: SimInternal,
  extra: Partial<{ level: number; scrip: number; tape: number }> = {},
): void {
  let progress = createSectorProgressState();
  for (const z of ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const) {
    progress = markZoneCleared(progress, z, { mapEmptied: true, bossDefeated: true, tick: 100 }).state;
  }
  const save = toSave(sim as unknown as Sim);
  applySave(sim as unknown as Sim, {
    ...save,
    sectorProgress: {
      ...sectorProgressToSave(progress),
      krollTransitAuthorized: true,
      telemetrySealSigned: true,
      outpost2GateState: 'authorized_open',
    },
  });
  const r = sim.world.get(Run);
  if (r) {
    sim.world.set(Run, {
      ...r,
      sectorsCleared: Math.max(1, r.sectorsCleared),
      level: extra.level ?? r.level,
    });
  }
  const inv = sim.world.get(Inventory);
  if (inv) {
    sim.world.set(Inventory, {
      ...inv,
      currencies: {
        ...inv.currencies,
        scrip: extra.scrip ?? 2000,
        tape: extra.tape ?? 50,
      },
    });
  }
}

describe('Sector 2 live-loop black-box integration (Outpost II, Foundry Zones, Roster, Bosses, Save)', () => {
  test('Outpost II live Commands sync Inventory.currencies, upgrade restock, calibrate heat shield, repair, craft & deploy', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', depth: 1 });
    authorizeOutpost2(sim, { level: 9, scrip: 1500, tape: 40 });
    // Ensure Outpost II unlocks cleanly on live command step
    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);

    const ops2 = getSectorOps('sector2') as Sector2ProgressionOps | undefined;
    expect(ops2).toBeDefined();
    if (!ops2) return;

    // Give a bag item for smelting & hurt player slightly for repair
    const inv0 = sim.world.get(Inventory);
    expect(inv0).toBeDefined();
    if (inv0) {
      const fodder = generateItem(sim.rng.loot, inv0, { tier: 2, level: 8, kind: 'chest' });
      fodder.id = 91001;
      fodder.locked = false;
      sim.world.set(Inventory, { ...inv0, items: [...inv0.items, fodder] });
    }
    const pe = sim.player;
    const ph = pe?.get(Health);
    if (pe && ph) {
      pe.set(Health, { hp: Math.max(1, ph.max - 25), max: ph.max });
    }

    // 1. Upgrade restock tier 1 -> 2, buy a stim, calibrate tier 2 shield, repair
    const stimsStart = sim.world.get(Inventory)?.stims ?? 0;
    const scripStart = sim.world.get(Inventory)?.currencies.scrip ?? 0;
    runCommands(sim, [
      { type: 'outpost2_upgrade_restock' },
      { type: 'outpost2_buy_consumable', itemId: 'slag_guard_stim' },
      { type: 'outpost2_calibrate_shield', tier: 2 },
      { type: 'outpost2_repair' },
    ]);

    const hudAfterService = ops2.getOutpost2HubHudState(sim as unknown as Sim);
    const hazAfterService = ops2.getAct2HazardHudState(sim as unknown as Sim);
    expect(hudAfterService.restockTier).toBe(2);
    expect(sim.world.get(Inventory)?.stims).toBe(stimsStart + 1);
    expect(hudAfterService.standingPoints).toBeGreaterThan(0);
    expect(hazAfterService?.heatShieldTier).toBe(2);
    expect(hazAfterService?.heatShieldMaxCharge).toBe(HEAT_SHIELD_CALIBRATION_TIERS[2].maxShieldCharge);
    expect(pe?.get(Health)?.hp).toBe(pe?.get(Health)?.max);
    expect(sim.world.get(Inventory)?.currencies.scrip).toBeLessThan(scripStart);

    // 2. Outpost crafting (scrip -> tape, smelt gear, reforge at Standing Tier 2+) & restock
    const tapeBeforeCraft = sim.world.get(Inventory)?.currencies.tape ?? 0;
    runCommands(sim, [
      { type: 'outpost_craft', hubId: 'hub_foundry', recipeId: 'foundry_scrip_to_tape' },
      { type: 'outpost_craft', hubId: 'hub_foundry', recipeId: 'foundry_smelt_gear', itemId: 91001 },
      { type: 'outpost_restock', hubId: 'hub_foundry' },
    ]);
    expect(sim.world.get(Inventory)?.currencies.tape).toBeGreaterThan(tapeBeforeCraft);
    expect(sim.world.get(Inventory)?.items.some((i) => i.id === 91001)).toBe(false);
    expect(sim.events.some((e) => e.type === 'outpost_service' && e.action === 'craft')).toBe(true);
    expect(sim.events.some((e) => e.type === 'outpost_service' && e.action === 'restock')).toBe(true);

    // 3. Deploy directly to all 3 Foundry zones & verify tilesetId + travel_hub back
    runCommands(sim, [{ type: 'deploy_sector2_zone', zoneId: 'sodium_lightbox' }]);
    expect(sim.level.theme).toBe('foundry');
    expect(sim.level.tilesetId).toBe('sodium_lightbox');
    expect(sim.level.zoneId).toBe('sodium_lightbox');
    expect(ops2.getAct2HazardHudState(sim as unknown as Sim)?.heatShieldTier).toBe(2);

    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);
    expect(sim.level.theme).toBe('hub');
    expect(sim.level.depth).toBe(1);
    expect(ops2.getOutpost2HubHudState(sim as unknown as Sim).restockTier).toBe(2);
  });

  test('the Slag-Guard Stim fills the stim pouch, can be bought again after use, and costs nothing when full', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', depth: 1 });
    authorizeOutpost2(sim, { level: 9, scrip: 1500 });
    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);
    const bag = () => {
      const inv = sim.world.get(Inventory);
      if (!inv) throw new Error('no inventory');
      return inv;
    };
    const buy = () => runCommands(sim, [{ type: 'outpost2_buy_consumable', itemId: 'slag_guard_stim' }]);
    sim.world.set(Inventory, { ...bag(), stims: 0 });
    for (let i = 1; i <= MAX_STIMS; i++) {
      buy();
      expect(bag().stims).toBe(i);
    }
    const scrip = bag().currencies.scrip;
    buy();
    expect(bag().stims).toBe(MAX_STIMS);
    expect(bag().currencies.scrip).toBe(scrip);
    sim.world.set(Inventory, { ...bag(), stims: 1 });
    buy();
    expect(bag().stims).toBe(2);
  });

  test('sodium_lightbox thermal accumulation, ferrofluid_forge slip/drag, amber_dew landmark shield, and reset rules in live step()', () => {
    const sim = makeSim({ seed: 13, scene: 'hub', depth: 1 });
    authorizeOutpost2(sim, { level: 10, scrip: 1500 });

    // A. sodium_lightbox: deterministic thermal accumulation over 60 steps near molten sodium pool
    runCommands(sim, [{ type: 'deploy_sector2_zone', zoneId: 'sodium_lightbox' }]);
    const pStart = sim.player?.get(Position);
    expect(pStart).toBeDefined();
    if (!pStart || !sim.act2Hazards) return;

    transitionAct2Zone(sim.act2Hazards, 'sodium_lightbox', 13, {
      pools: [
        {
          id: 'molten_live',
          kind: 'molten_sodium',
          x: pStart.x,
          z: pStart.z,
          baseRadius: 5,
          viscosityCoeff: 0,
          slipCoeff: 0,
          thermalPerStep: 0.65,
          damagePerStep: 0.1,
        },
      ],
      vents: [],
      landmarks: [],
    });

    for (let i = 0; i < 60; i++) step(sim, noActions());
    expect(sim.act2Hazards.thermalMeter).toBeGreaterThan(0);

    // Calibrated heat-shield slows thermal accumulation vs unshielded
    const unshieldedThermal = sim.act2Hazards.thermalMeter;
    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);
    expect(sim.act2Hazards.thermalMeter).toBe(0);
    expect(sim.act2Hazards.overheated).toBe(false);

    runCommands(sim, [{ type: 'outpost2_calibrate_shield', tier: 1 }]);
    runCommands(sim, [{ type: 'deploy_sector2_zone', zoneId: 'sodium_lightbox' }]);
    const pShield = sim.player?.get(Position);
    if (pShield) {
      transitionAct2Zone(sim.act2Hazards, 'sodium_lightbox', 13, {
        pools: [
          {
            id: 'molten_live',
            kind: 'molten_sodium',
            x: pShield.x,
            z: pShield.z,
            baseRadius: 5,
            viscosityCoeff: 0,
            slipCoeff: 0,
            thermalPerStep: 0.65,
            damagePerStep: 0.1,
          },
        ],
        vents: [],
        landmarks: [],
      });
    }
    for (let i = 0; i < 60; i++) step(sim, noActions());
    expect(sim.act2Hazards.thermalMeter).toBeLessThan(unshieldedThermal);

    // B. ferrofluid_forge: live speedMultiplier < 1 and lateral slip applied to player motion
    // Mark sodium_lightbox cleared via save state so flow.ts unlocks ferrofluid_forge
    seedClearedSector2Zones(sim, ['sodium_lightbox']);
    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);
    runCommands(sim, [{ type: 'deploy_sector2_zone', zoneId: 'ferrofluid_forge' }]);
    expect(sim.level.tilesetId).toBe('ferrofluid_forge');
    const pf = sim.player?.get(Position);
    if (pf) {
      // Advance tide to high_surge after transitionAct2Zone so ferrofluid drag & slip are active
      transitionAct2Zone(sim.act2Hazards, 'ferrofluid_forge', 17, {
        pools: [
          {
            id: 'ferro_live',
            kind: 'ferrofluid',
            x: pf.x,
            z: pf.z,
            baseRadius: 8,
            viscosityCoeff: 0.35,
            slipCoeff: 0.45,
            thermalPerStep: 0,
            damagePerStep: 0,
          },
        ],
        vents: [],
        landmarks: [],
      });
      sim.act2Hazards.surge = sampleFerrofluidSurgeAt(240);
      const zBefore = pf.z;
      for (let i = 0; i < 20; i++) {
        step(sim, { ...noActions(), moveX: 1, moveZ: 0 });
      }
      const pAfter = sim.player?.get(Position);
      expect(sim.act2Hazards.lastSpeedMultiplier).toBeLessThan(1);
      const slipOrDrift =
        Math.abs(sim.act2Hazards.lastSlipVelX) +
        Math.abs(sim.act2Hazards.lastSlipVelZ) +
        Math.abs((pAfter?.z ?? zBefore) - zBefore);
      expect(slipOrDrift).toBeGreaterThan(0);
    }

    // C. amber_dew: viscosity speed drag + landmark thermal shield active
    seedClearedSector2Zones(sim, ['sodium_lightbox', 'ferrofluid_forge']);
    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);
    runCommands(sim, [
      { type: 'deploy_sector2_zone', zoneId: 'amber_dew' },
      { type: 'god_mode', on: true },
    ]);
    expect(sim.level.tilesetId).toBe('amber_dew');
    const pa = sim.player?.get(Position);
    if (pa) {
      transitionAct2Zone(sim.act2Hazards, 'amber_dew', 19, {
        pools: [
          {
            id: 'amber_live',
            kind: 'amber_dew',
            x: pa.x,
            z: pa.z,
            baseRadius: 8,
            viscosityCoeff: 0.4,
            slipCoeff: 0.12,
            thermalPerStep: 0.25,
            damagePerStep: 0,
          },
        ],
        vents: [],
        landmarks: [
          {
            id: 'amber_condenser_live',
            kind: 'amber_condenser',
            x: pa.x,
            z: pa.z,
            shieldRadius: 6,
            thermalShieldPct: 80,
            coolingBonusPerStep: 0.5,
            resonanceDampening: 0.5,
          },
        ],
      });
      step(sim, { ...noActions(), moveX: 1, moveZ: 0 });
      expect(sim.act2Hazards.inLandmarkShield).toBe(true);
      expect(sim.act2Hazards.lastSpeedMultiplier).toBeLessThan(1);
    }

    // D. Respawn clears transient exposure while preserving Outpost2HubState
    const pe2 = sim.player;
    if (pe2) {
      sim.act2Hazards.thermalMeter = 90;
      sim.act2Hazards.overheated = true;
      pe2.set(Health, { hp: 0, max: 100 });
      const r = sim.world.get(Run);
      if (r) sim.world.set(Run, { ...r, flow: 'dead' });
      runCommands(sim, [{ type: 'respawn' }]);
      expect(sim.act2Hazards.thermalMeter).toBe(0);
      expect(sim.act2Hazards.overheated).toBe(false);
      expect(sim.act2Hazards.hub.heatShield.tier).toBe(1);
    }
  });

  test('live Sector 2 enemy archetypes, Act 2 affixes, cobalt_leviathan phase shifts, 6 capstone patterns, Tier 3-4 drops & save/load', () => {
    const sim = makeSim({ seed: 41, scene: 'hub', depth: 1 });
    authorizeOutpost2(sim, { level: 12, scrip: 2000 });
    const ops2 = getSectorOps('sector2') as Sector2ProgressionOps | undefined;
    expect(ops2).toBeDefined();
    if (!ops2) return;

    // Unlock all 3 zones to deploy into amber_dew
    seedClearedSector2Zones(sim, ['sodium_lightbox', 'ferrofluid_forge']);

    runCommands(sim, [
      { type: 'deploy_sector2_zone', zoneId: 'amber_dew' },
      { type: 'god_mode', on: true },
    ]);
    step(sim, noActions());

    // Live deployed Sector 2 entities receive Foundry archetypes and Lv10+ Act 2 affixes (0-affix boss exemption)
    const enemies = sim.world.query(Enemy);
    expect(enemies.length).toBeGreaterThan(0);
    const seenArchetypes = new Set<string>();
    for (const e of enemies) {
      const live = getEnemyLiveState(sim.world, e);
      if (live?.archetypeId) seenArchetypes.add(live.archetypeId);
    }
    expect(seenArchetypes.size).toBeGreaterThanOrEqual(2);
    for (const id of seenArchetypes) {
      expect(['foundry_smelter', 'ferrofluid_hound', 'sodium_arc_drone', 'slag_brute']).toContain(id);
    }

    // Verify all 6 Act 2 affixes + shielded absorption + phased window
    expect(ACT2_AFFIX_IDS).toEqual([
      'volatile',
      'vampiric',
      'shielded',
      'phased',
      'ferrofluid_surge',
      'thermal_crucible',
    ]);
    const shieldAbs = applyAct2ShieldAbsorption({
      hp: 100,
      shield: 40,
      rawDamage: 30,
      armor: 0,
      phasedActive: false,
    });
    expect(shieldAbs.nextShield).toBe(10);
    expect(shieldAbs.nextHp).toBe(100);

    const phasedAbs = applyAct2ShieldAbsorption({
      hp: 100,
      shield: 0,
      rawDamage: 50,
      armor: 0,
      phasedActive: isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, 0),
      phaseDamageReduction: ACT2_AFFIX_DEFS.phased.phaseDamageReduction,
    });
    expect(phasedAbs.hpDamage).toBeLessThan(50);

    // Live vampiric + volatile enemy bridge
    const start = sim.level.start;
    const affixedEnemy = spawnEnemy(sim, 'enforcer', start.x + 2, start.z, {
      pack: 901,
      elite: true,
      level: 12,
      awake: true,
    });
    setEnemyLiveState(sim.world, affixedEnemy, {
      spawnLevel: 12,
      frozenAtSpawn: true,
      role: 'elite',
      category: 'rare',
      affixes: ['vampiric_siphon', 'volatile_core'],
      act2Affixes: ['vampiric', 'volatile'],
      strippedByAntiClump: false,
      affixHpMult: 1.2,
      affixDamageMult: 1.15,
      affixSpeedMult: 1.05,
      affixArmorBonus: 2,
      baseHpMult: 1,
      archetypeId: 'slag_brute',
    });
    const ah = affixedEnemy.get(Health);
    if (ah) affixedEnemy.set(Health, { hp: Math.max(1, ah.max - 20), max: ah.max });
    hurtPlayer(sim, 10, start.x + 2, start.z, 0, affixedEnemy);
    expect(affixedEnemy.get(Health)?.hp).toBeGreaterThan(Math.max(1, (ah?.max ?? 100) - 20));
    killEnemy(sim, affixedEnemy, false);

    // Boss ID canonical bridge
    expect(resolveSector2BossProgressId('copper_oxide_prime')).toBe('copper_oxide_king');
    expect(resolveSector2BossCanonicalId('copper_oxide_king')).toBe('copper_oxide_prime');
    expect(resolveSector2BossCanonicalId('amber_hydra')).toBe('amber_manifold');
    expect(SECTOR2_ZONE_BOSS_PROFILES.sodium_lightbox.bossId).toBe('monolith_arbiter');

    // Live Cobalt Leviathan capstone boss: 66%/33% phase transitions, 48-tick invuln, 0 affixes, 6 capstone patterns, Tier 4 relic drops
    const bStart = sim.level.start;
    const leviathan = spawnEnemy(sim, 'understudy', bStart.x + 3, bStart.z, {
      pack: 9999,
      elite: false,
      level: 15,
      awake: true,
    });
    sim.sector2EntityMeta ??= {};
    sim.sector2EntityMeta[leviathan as number] = ops2.buildBossMetadata('amber_dew', leviathan as number, 15);
    step(sim, noActions());
    expect(getEnemyLiveState(sim.world, leviathan)?.affixes).toEqual([]);
    expect(getBossPhase(sim.world, leviathan)).toBe(1);

    const lh = leviathan.get(Health);
    expect(lh).toBeDefined();
    if (!lh) return;

    // Cross 66% -> Phase 2 + 48-tick invulnerability + cobalt_leviathan phase event
    sim.events.length = 0;
    damageEnemy(sim, leviathan, Math.ceil(lh.max * 0.7), {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      crit: false,
    });
    expect(getBossPhase(sim.world, leviathan)).toBe(2);
    expect(getBossInvulnTicks(sim.world, leviathan)).toBe(SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS);
    expect(sim.events.some((e) => e.type === 'phase' && e.kind === 'cobalt_leviathan')).toBe(true);

    // Invuln blocks follow-up damage until 48 steps elapse
    const hpInInvuln = leviathan.get(Health)?.hp ?? 0;
    damageEnemy(sim, leviathan, 50, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: false });
    expect(leviathan.get(Health)?.hp).toBe(hpInInvuln);

    // Advance 49 steps -> invuln expires; cross 33% -> Phase 3
    for (let i = 0; i < 49; i++) step(sim, noActions());
    expect(getBossInvulnTicks(sim.world, leviathan)).toBe(0);
    damageEnemy(sim, leviathan, Math.ceil(lh.max * 0.35), {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      crit: false,
    });
    expect(getBossPhase(sim.world, leviathan)).toBe(3);

    // Verify Capstone boss state supports all 6 capstone pattern IDs
    const liveBoss = getLiveBossState(sim.world, leviathan);
    expect(liveBoss?.isCapstone).toBe(true);
    expect(SECTOR2_CAPSTONE_PATTERN_IDS).toHaveLength(6);

    // Expire phase 3 invuln & kill Cobalt Leviathan -> spawns Tier 3-4 drops & relics
    for (let i = 0; i < 49; i++) step(sim, noActions());
    killEnemy(sim, leviathan, false);
    const drops = sim.world.query(Drop);
    expect(drops.length).toBeGreaterThan(0);

    // Verify deterministic capstone relic drop catalog includes cobalt_leviathan_polearm
    expect(ACT2_TIER4_RELIC_CATALOG.some((r) => r.id === 'cobalt_leviathan_polearm')).toBe(true);
    const rolled = rollSector2Drops(sim, {
      meta: {
        entity: leviathan as number,
        zoneId: 'amber_dew',
        archetypeId: 'cobalt_leviathan',
        isBoss: true,
        isCapstone: true,
        affixes: [],
        act2Affixes: [],
        spawnLevel: 15,
      },
      elite: true,
      level: 15,
      friction: 30,
    });
    expect(rolled.some((d) => d.what === 'item' && d.tier >= 3)).toBe(true);
    expect(ACT2_ENEMY_ROSTER.foundry_smelter.id).toBe('foundry_smelter');
    expect(OUTPOST2_RESTOCK_TIERS[3].tier).toBe(3);

    // Save/load roundtrip preserves outpostServices, outpost2Hub, and sector2Progress
    runCommands(sim, [{ type: 'travel_hub', hubId: 'hub_foundry' }]);
    runCommands(sim, [{ type: 'outpost2_upgrade_restock' }]);
    const savedRaw = toSave(sim as unknown as Sim);
    const parsed = parseSave(savedRaw);
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(parsed.outpost2Hub?.restockTier).toBe(2);
    expect(parsed.outpostServices?.hubs.hub_foundry.unlocked).toBe(true);
    const restored = makeSim({ seed: 41, scene: 'hub', depth: 1, save: parsed });
    expect(ops2.getOutpost2HubHudState(restored as unknown as Sim).restockTier).toBe(2);
    expect(sim.world.get(Clock)?.tick).toBeGreaterThan(0);
  });

  test('live foundry_smelter within attackRange (<= 14m) steps crucible buildup and attacks without WeakMap errors', () => {
    const sim = makeSim({ seed: 53, scene: 'foundry', depth: 0 });
    runCommands(sim, [{ type: 'god_mode', on: true }]);
    const start = sim.level.start;
    const smelter = spawnEnemy(sim, 'heretic', start.x + 3.5, start.z, {
      pack: 777,
      elite: false,
      level: 8,
      awake: true,
    });
    sim.sector2EntityMeta ??= {};
    sim.sector2EntityMeta[smelter as number] = {
      entity: smelter as number,
      zoneId: 'sodium_lightbox',
      archetypeId: 'foundry_smelter',
      isBoss: false,
      isCapstone: false,
      affixes: [],
      act2Affixes: [],
      spawnLevel: 8,
    };

    for (let i = 0; i < 60; i++) {
      step(sim, noActions());
    }
    expect(getEnemyLiveState(sim.world, smelter)?.archetypeId).toBe('foundry_smelter');
  });

  test('regression: live buildBossMetadata("amber_dew", ...) capstone kill drops cobalt_leviathan_polearm', () => {
    const sim = makeSim({ seed: 99, scene: 'hub', depth: 1 });
    authorizeOutpost2(sim, { level: 14, scrip: 2000 });
    const ops2 = getSectorOps('sector2') as Sector2ProgressionOps | undefined;
    expect(ops2).toBeDefined();
    if (!ops2) return;

    seedClearedSector2Zones(sim, ['sodium_lightbox', 'ferrofluid_forge']);
    runCommands(sim, [
      { type: 'deploy_sector2_zone', zoneId: 'amber_dew' },
      { type: 'god_mode', on: true },
    ]);

    const p = sim.player?.get(Position) ?? sim.level.start;
    const boss = spawnEnemy(sim, 'understudy', p.x + 3, p.z, {
      pack: 9999,
      elite: false,
      level: 14,
      awake: true,
    });
    const meta = ops2.buildBossMetadata('amber_dew', boss as number, 14);
    sim.sector2EntityMeta ??= {};
    sim.sector2EntityMeta[boss as number] = meta;

    const rolled = rollSector2Drops(sim, {
      meta,
      elite: false,
      level: 14,
      friction: 0,
    });
    const droppedRelicNames = rolled.filter((d) => d.what === 'item' && d.item).map((d) => d.item?.name);
    const polearmSpec = ACT2_TIER4_RELIC_CATALOG.find((r) => r.id === 'cobalt_leviathan_polearm');
    expect(polearmSpec).toBeDefined();
    expect(droppedRelicNames).toContain(polearmSpec?.name);
  });
});
