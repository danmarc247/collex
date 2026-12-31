import type * as THREE from 'three/webgpu';
import { isTestModeSearch } from '../../engine/reducedMotion';
import { observeWorld } from '../../sim/observations';
import {
  activeContract,
  currencyReach,
  getOnboardingStage,
  isCampaignCleared,
  type OnboardingStage,
  readRepair,
  trainingLevel,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import { createPassivesFeed } from '../combatHudFeed';
import { createCampaignFeed } from '../contracts/campaignProgress';
import type { HudState } from '../contracts/hudState';
import { stimSeconds } from '../contracts/stim';
import { createActionCombat } from './actionCombat';
import { createAilmentsFeed } from './ailments';
import { createBossFeed } from './boss';
import { createBossBox } from './bossBox';
import { createCharacterFeed } from './character';
import { createClearanceFeed } from './clearance';
import { createComboHintFeed } from './comboHint';
import { createEnemyPass } from './enemies';
import { createFloats } from './floats';
import { createHubLabels } from './hubLabels';
import { createInspectorFeed } from './inspector';
import { createInventoryFeed } from './inventory';
import { createLevelUpFeed } from './levelUp';
import { createLootLabels } from './loot';
import { createMinimapFeed } from './minimap';
import { createOutpostPanels } from './outpostPanels';
import { createPartnerFeed } from './partner';
import { inPrologueCorridor, placeText, prologueProgress, stationPrompt } from './place';
import { pointPrompt } from './pointPrompt';
import { createProjector } from './project';
import { createProvingFeed } from './proving';
import { createTrialFeed } from './provingTrial';
import { repairPrompt } from './repairPrompt';
import { createSector2Feed } from './sector2';
import { createSkillsFeed } from './skills';
import { type HudSync, type HudSyncOptions, isOutpostHudTarget, type OutpostHudTarget } from './types';

export {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
  buildTelemetryWallSnapshot,
} from '../contracts/outpostSnapshots';
export { HUD_SYNC } from './tuning.data';
export type { HudSync, HudSyncOptions, OutpostHudTarget } from './types';

/**
 * Copies the few values the HUD needs out of the simulation, once per rendered frame.
 * One-way: nothing here writes to the simulation.
 *
 * Every part of the HUD has its own module in `hudSync/`. A module hands out the object of the last frame
 * until one of its values changes, so the HUD redraws only what is new. This file only connects them.
 */
export function createHudSync(
  v3: THREE.Vector3,
  hudOrOptions?: OutpostHudTarget | HudSyncOptions | null,
): HudSync {
  const actionCombat = createActionCombat();
  const campaignFeed = createCampaignFeed();
  const options: HudSyncOptions = isOutpostHudTarget(hudOrOptions)
    ? { hud: hudOrOptions }
    : (hudOrOptions ?? {});
  let boundHud = options.hud ?? null;
  const project = createProjector(v3);
  const floats = createFloats(project);
  const minimap = createMinimapFeed();
  const enemies = createEnemyPass(project, minimap, options.getEnemyNameplatesEnabled);
  const hubLabels = createHubLabels(project, options.pointer);
  const loot = createLootLabels(project, minimap, options.loot);
  const characterFeed = createCharacterFeed();
  const inventory = createInventoryFeed();
  const ailmentsFeed = createAilmentsFeed();
  const passives = createPassivesFeed();
  const levelUp = createLevelUpFeed();
  const comboHint = createComboHintFeed();
  const skills = createSkillsFeed();
  const boss = createBossFeed();
  const bossBox = createBossBox(project);
  const clearance = createClearanceFeed();
  const proving = createProvingFeed();
  const trial = createTrialFeed();
  const inspector = createInspectorFeed();
  const partner = createPartnerFeed();
  const panels = createOutpostPanels(options.seenBeatIds);
  const sector2 = createSector2Feed();
  const me = { x: 0, z: 0, angle: 0 };
  const patch: Partial<HudState> = {};
  let activePanelHud: OutpostHudTarget | null = null;
  let lastLevel: Sim['level'] | undefined;
  let lastClears = -1;
  let scaled = false;
  let activeStage: OnboardingStage = 3;
  const stagedBase: OutpostHudTarget = {
    updateStash(viewModel) {
      if (!activePanelHud) return;
      activePanelHud.updateStash(
        Object.assign({}, viewModel, { onboardingStage: activeStage, training: patch.training }),
      );
    },
    updateBounties(state, dossier, wings, outpost2, hubDepth) {
      if (!activePanelHud) return;
      const stagedState = state ? Object.assign({}, state, { onboardingStage: activeStage }) : state;
      activePanelHud.updateBounties(stagedState, dossier, wings, outpost2, hubDepth);
    },
    updateTelemetryWall(wall, debriefs, outpost2, hubDepth) {
      activePanelHud?.updateTelemetryWall(wall, debriefs, outpost2, hubDepth);
    },
  };
  const stagedPanelHud: OutpostHudTarget = {
    ...stagedBase,
    getActiveOutpostPanel: () => activePanelHud?.getActiveOutpostPanel?.() ?? null,
  };

  return {
    bark: floats.bark,
    setOutpostHud(hud) {
      boundHud = hud;
      panels.forget();
    },
    reset() {
      actionCombat.reset();
      floats.reset();
      minimap.reset();
      ailmentsFeed.reset();
      passives.reset();
      skills.reset();
      boss.reset();
      clearance.reset();
      proving.reset();
      trial.reset();
      inspector.reset();
      partner.reset();
      panels.forget();
      sector2.reset();
    },
    build(sim, events, rig, focus, vp, dt, outpostHud) {
      const world = observeWorld(sim);
      const { run, inventory: inv, stock } = world;
      if (!run || !inv || !stock) return {};
      const inOutpost = run.scene === 'hub';

      floats.read(events, focus, sim.level?.tilesetId);
      floats.advance(rig, vp, dt);
      const testMode = Boolean((rig as { testMode?: boolean } | null)?.testMode) || isTestModeSearch();
      if (lastLevel !== sim.level || lastClears !== run.sectorsCleared) {
        lastLevel = sim.level;
        lastClears = run.sectorsCleared;
        scaled = isCampaignCleared(sim);
      }
      const training = testMode || scaled ? 30 : trainingLevel(sim.seenBeatIds);
      const levelChanged = minimap.begin(sim, events, dt, training);
      const vitals = characterFeed.vitals(world);
      const scan = enemies.read(sim, run.level, rig, focus, vp);
      loot.read(world, rig, focus, vp, currencyReach(sim), !inOutpost && !inPrologueCorridor(sim, run));
      const hubCrew = inOutpost && run.depth === 0 ? options.getHubCrew?.() : undefined;
      minimap.finish(sim, run.exitOpen, focus, scan, hubCrew);
      const chassis = world.chassis;
      const ailments = world.ailments;
      const clearanceNow = clearance.read(sim, run, scan, levelChanged);

      const onboardingStage = getOnboardingStage(sim, { testMode, scaled });
      activeStage = onboardingStage;
      patch.training = training;

      const panelHud = outpostHud !== undefined ? outpostHud : boundHud;
      if (!inOutpost) panels.forget();
      else if (panelHud) {
        activePanelHud = panelHud;
        panels.update(panelHud.getActiveOutpostPanel ? stagedPanelHud : stagedBase, sim, ailments);
      }

      me.x = focus.x;
      me.z = focus.z;
      me.angle = vitals.angle;

      patch.scene = run.scene;
      patch.place = placeText(sim, run);
      patch.depth = run.depth;
      patch.hp = vitals.hp;
      patch.hpMax = vitals.hpMax;
      patch.energy = vitals.energy;
      patch.energyMax = vitals.energyMax;
      patch.dodgeCooling = vitals.dodgeCooling;
      patch.dodgeCooldownPct = vitals.dodgeCooldownPct;
      patch.compliance = run.compliance;
      patch.friction = run.friction;
      patch.streak = run.streak;
      if (levelChanged || inOutpost || vitals.hp <= 0) actionCombat.reset();
      patch.actionStamp = inOutpost || vitals.hp <= 0 ? null : actionCombat.read(world.tick, events, run);
      patch.stimCooldown = stimSeconds(inv.stimCooldown);
      patch.currencies = inventory.currencies(inv.currencies);
      patch.kills = run.kills;
      patch.workshop = inv.workshop;
      patch.items = inv.items;
      patch.equipped = inv.equipped;
      patch.sheet = inventory.sheet(inv.equipped, inv.sovereignCatalysts);
      patch.character = characterFeed.character(
        run,
        vitals.weaponClass,
        inv.equipped.weapon !== null,
        chassis,
        inv.sovereignCatalysts,
      );
      patch.prompt =
        stationPrompt(run, focus, training) ?? pointPrompt(world.point) ?? repairPrompt(readRepair(sim));
      patch.point = world.point;
      patch.stock = inventory.stock(stock);
      patch.telemetry = characterFeed.record(run);
      patch.map = minimap.map(sim);
      patch.me = me;
      patch.azimuth = rig.azimuth;
      patch.dots = minimap.dots;
      patch.minimap = minimap.feed;
      patch.barks = floats.barks();
      const gained = levelUp.read(sim, events, dt);
      patch.levelUp = gained.line;
      patch.newUnlocks = gained.unlocks;
      patch.comboHint = comboHint.read(sim);
      patch.floats = floats.shown;
      patch.enemyBars = enemies.bars;
      patch.hubLabels = hubLabels(
        sim.level.stations,
        inOutpost,
        run.nearStation,
        options.alwaysShowHubNames?.() ?? true,
        rig,
        vp,
        hubCrew,
        focus,
        run.depth === 0 && run.sectorsCleared === 0,
        run.depth <= 1 ? sim.shiftIntro?.beat : undefined,
        inOutpost ? world.npcs : undefined,
        onboardingStage,
        training,
        run.depth,
        inOutpost ? options.getHubOperators?.() : undefined,
        patch.prompt?.text.startsWith('F  Talk to ') ? patch.prompt.station : undefined,
      );
      if (patch.hubLabels.some((l) => l.talkKey)) patch.prompt = null;
      patch.loot = loot.labels;
      patch.nearbyScrip = loot.nearbyScrip;
      patch.ailments = ailmentsFeed.read(ailments);
      patch.armorLossSteps = world.armorLossSteps;
      patch.passives = passives.read(sim);
      patch.skills = skills.read(sim, inv.equipped, vitals.energy, run.level, chassis);
      patch.boss = boss.read(scan.boss, sim.level.tilesetId);
      patch.bossBox = bossBox.read(scan.boss, rig, vp);
      patch.sectorClearance = inPrologueCorridor(sim, run) ? null : clearanceNow;
      patch.sector2 = sector2.hazards(sim, run);
      patch.outpost2 = sector2.services(sim, run);
      patch.provingMode = inOutpost ? (sim.provingBay?.mode ?? null) : null;
      patch.proving = proving.read(sim, focus, inOutpost && training >= 5);
      patch.trial = trial.read(sim, events, dt, inOutpost && (scaled || run.depth === 0));
      patch.partner = partner.read(sim, focus, rig.azimuth, inOutpost);
      patch.inspector = inspector.read(sim, focus);
      patch.prologue = prologueProgress(sim);
      patch.onboardingStage = onboardingStage;
      const camp = campaignFeed.read(sim);
      patch.campaign = camp.campaign;
      patch.sector1Gate = camp.sector1Gate;
      patch.contract = inOutpost ? null : activeContract(sim);
      return patch;
    },
  };
}
