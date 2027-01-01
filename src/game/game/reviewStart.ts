import { createRng, deriveSeed, hexToWorld } from '../../sim/core';
import { askReviewInspector, spotBeforeInspector } from '../../sim/debugInspectors';
import { askReviewPartner, stagePartnerReview } from '../../sim/debugPartners';
import { lineUpRanks } from '../../sim/debugRankMarks';
import { signReviewReplay, stageReplayReview } from '../../sim/debugReplays';
import { lineUpSupport, placeSupportReview } from '../../sim/debugSupportRoles';
import { debugTravel } from '../../sim/debugTravel';
import { ACT5_RELIC_CATALOG } from '../../sim/enemies';
import { ACTION_GEAR, addItem, BASE_BY_ID, BASES, equip, generateItem, makeGem } from '../../sim/items';
import { LevelBuilder, rectCenter } from '../../sim/level';
import { Surface } from '../../sim/level/schema';
import {
  applyZoneRuns,
  ENEMY_AILMENT_IDS,
  ensureSector1State,
  enterLevel,
  getEnemyAilmentState,
  makeSectorFiveRelic,
  markZoneCleared,
  readLateZoneHazards,
  type SimInternal,
  setActiveChassisProfile,
  setLateZoneHazards,
  setSector1Progress,
} from '../../sim/systems';
import { noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { Enemy, Health, Inventory, Player, Position, PrevPosition } from '../../sim/world/traits';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';
import { deployZoneById, jumpToZone } from '../deployZone';
import { spotBeforeFault } from './reviewAir';
import { carriedReviewFight, layFloorReview, spotBeforeExhibit } from './reviewArsenal';
import { prepareBossReview } from './reviewBosses';
import { prepareBreakupReview } from './reviewBreakup';
import { prepareComboReview } from './reviewCombos';
import { prepareCrossfadeReview } from './reviewCrossfade';
import { prepareEntranceReview } from './reviewEntrance';
import { prepareFigureReview } from './reviewFigures';
import { prepareInkReview, spotBesideLandmark } from './reviewInk';
import { packTierRoles } from './reviewItems';
import { spotBesideLitter } from './reviewLitter';
import { prepareLowWallReview, spotBehindWall } from './reviewLowWalls';
import { prepareMotionReview, spotInTheOpen } from './reviewMotion';
import { spotAmongObjects } from './reviewObjects';
import { prepareOutpostReview } from './reviewOutpost';
import { spotBeforePeople } from './reviewPeople';
import { spotBeforePicture } from './reviewPictures';
import { spotNearPoint } from './reviewPoint';
import { spotBeforeBeam } from './reviewPrism';
import { prepareReactionReview } from './reviewReactions';
import { prepareRelicReview } from './reviewRelics';
import {
  packItemTexts,
  packSectorRelics,
  prepareFinaleSilenceReview,
  RELIC_REVIEW_FIGHT,
  spotBeforeIdlePack,
  spotBeforeLightWall,
  spotBeforeOperator,
} from './reviewScenes';
import { spotBeforeTerminal } from './reviewScreens';
import { spotBesideService } from './reviewService';
import { prepareSkillReview, SKILL_REVIEW_FIGHT } from './reviewSkills';
import { prepareStreakReview } from './reviewStreak';
import { prepareTacticalReview } from './reviewTactical';
import { spotAmongTowers } from './reviewTowers';
import { prepareTraceReview } from './reviewTraces';
import { layUncanny, packUncanny, spotForUncanny } from './reviewUncanny';

/** Sector I opens its Zones in order, so the ones before count as cleared. */
function openSectorOneZone(sim: Sim, zoneId: string): boolean {
  const state = ensureSector1State(sim as SimInternal);
  const progress = (['corroded_noir', 'subdeck_media'] as const).reduce(
    (before, cleared) => markZoneCleared(before, cleared).state,
    state.progress,
  );
  setSector1Progress(sim as SimInternal, state, progress);
  return deployZoneById(sim, zoneId);
}

const COMBO_SKILLS = ['sodium_flare', 'rebar_sweep', 'arc_discharge', 'cryo_vent'] as const;

/** Every enemy carries one ailment that lasts until a combo uses it up, and survives a long look. */
function ailEveryEnemy(sim: Sim): void {
  [...sim.world.query(Enemy, Health)].forEach((enemy, i) => {
    enemy.set(Health, { hp: 4000, max: 4000 });
    const id = ENEMY_AILMENT_IDS[i % ENEMY_AILMENT_IDS.length];
    if (!id) return;
    const slot = getEnemyAilmentState(sim, enemy).slots[id];
    slot.active = true;
    slot.stacks = 1;
    slot.remainingSteps = 60 * 60 * 30;
  });
}

const isReplayReview = ({ id }: Review): boolean =>
  id === 'replay-board' || id === 'side-room' || id.startsWith('contract-');

export function prepareReview(sim: Sim, review: Review) {
  if (prepareCrossfadeReview(sim, review) || prepareBreakupReview(sim, review)) return;
  if (review.id === 'dialogue-room') {
    const b = new LevelBuilder(26, 26);
    const room = { x: 1, y: 1, w: 24, h: 24 };
    b.fillRect(room, Surface.ASPHALT);
    b.enclose();
    b.rooms.push({ ...room, id: 0, kind: 'start', zone: 'street', anchor: true });
    const level = b.toLevel('reference', 7, 0, { x: 20.5, z: 13.5 }, { x: 0, z: 0 });
    level.tilesetId = 'corroded_noir';
    enterLevel(sim as SimInternal, level, 'reference', 0);
    return;
  }
  if (review.id === 'finale-silence') {
    prepareFinaleSilenceReview(sim);
    return;
  }
  if (review.id.startsWith('partner-')) askReviewPartner(sim, review.id);
  if (isReplayReview(review)) signReviewReplay(sim, review.id, 'look' in review ? review.look : null);
  askReviewInspector(sim, review.id);
  // These staging positions were authored against the original lamp rows and cable trunk.
  if (review.issue === 'impossible-arsenal' || review.id === 'landmark-cables') {
    const seed = deriveSeed(review.seed, 'sector1:corroded_noir:0');
    applyZoneRuns(sim, { corroded_noir: { seed, finished: 0, opened: {} } });
  }
  if ('zone' in review && !jumpToZone(sim, review.zone)) throw Error('Missing review zone');
  if (
    'look' in review &&
    !jumpToZone(sim, review.look) &&
    !openSectorOneZone(sim, review.look) &&
    !debugTravel(sim as SimInternal, review.look)
  )
    throw Error('Missing review tileset');
  const actions = noActions();
  if ('hazard' in review) {
    if (!jumpToZone(sim, review.hazard)) throw Error('Missing hazard zone');
    setLateZoneHazards(sim, true);
    actions.commands.push({ type: 'clear_enemies' });
  } else {
    setLateZoneHazards(sim, false);
  }
  if ('profile' in review) setActiveChassisProfile(sim, review.profile);
  if ('profile' in review || review.scene === 'foundry') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    const rng = createRng(review.seed);
    for (const kind of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
      const item = generateItem(rng, inv, { kind, level: review.level, tier: 2 });
      addItem(inv, item);
      equip(inv, item.id);
    }
  }
  if (review.id === 'action-gear') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    const rng = createRng(review.seed);
    for (const d of ACTION_GEAR) {
      const kind = BASE_BY_ID.get(d.base)?.kind;
      if (!kind) throw Error(d.base);
      const roll = () => generateItem(rng, inv, { kind, base: d.base, tier: d.tier, level: review.level });
      let item = roll();
      for (let n = 0; item.name !== d.name && n < 32; n++) item = roll();
      if (item.name !== d.name) throw Error(d.name);
      addItem(inv, item);
      if (['Enemy Scanner Visor', 'Blue Trail Waders', 'Kray\u2019s Triple Strike Gloves'].includes(d.name))
        equip(inv, item.id);
    }
    for (const relic of ACT5_RELIC_CATALOG) addItem(inv, makeSectorFiveRelic(rng, inv, relic, review.level));
    addItem(inv, makeGem(rng, inv, 'cue', review.level, 3, 'cue_second_take'));
    actions.commands.push(
      { type: 'god_mode', on: true },
      { type: 'assign_skill', slot: 1, skillId: 'telemetry_ping' },
      { type: 'assign_skill', slot: 2, skillId: 'arc_discharge' },
      { type: 'assign_skill', slot: 3, skillId: 'hydraulic_surge' },
    );
  }
  if ('model' in review || 'wears' in review) {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    packUncanny(inv, review);
  }
  if (review.id === 'loot-filter') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    // One of each type in the bag, so that no drop is shown just for being the first of its type.
    const rng = createRng(review.seed);
    for (const { id, kind } of BASES)
      addItem(inv, generateItem(rng, inv, { kind, base: id, tier: 2, level: review.level }));
    actions.commands.push(
      { type: 'clear_enemies' },
      ...([1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6] as const).map(
        (tier) => ({ type: 'spawn_item', tier }) as const,
      ),
    );
  }
  if (review.id === 'item-texts') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    packItemTexts(inv, review.seed, review.level);
  }
  if (review.id === 'tier-roles' || review.id === 'menu-motion') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    packTierRoles(inv, review.seed, review.level);
  }
  if (review.id === 'sector-relics') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    packSectorRelics(inv, review.seed, review.level);
    actions.commands.push(...RELIC_REVIEW_FIGHT);
  }
  if (
    review.id === 'floor-litter' ||
    review.id.endsWith('-towers') ||
    review.id === 'neon-pictures' ||
    review.id === 'generated-media' ||
    review.id.startsWith('objects-') ||
    review.id.startsWith('landmark-') ||
    review.id.startsWith('service-')
  )
    actions.commands.push({ type: 'clear_enemies' });
  if (review.id === 'white-boss-fight')
    actions.commands.push(
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 6 },
    );
  if (
    review.id === 'support-roles' ||
    review.id.startsWith('partner-') ||
    review.id.startsWith('contract-') ||
    review.id.startsWith('inspector-')
  )
    actions.commands.push({ type: 'god_mode', on: true });
  if (
    /^(hero-play|arsenal-|gear-|ranks-|air-|heavy-hits|motion-(hero|duel|fight|boss|body|baton|shotgun|rifle))/.test(
      review.id,
    )
  )
    actions.commands.push({ type: 'clear_enemies' }, { type: 'god_mode', on: true });
  if (review.id === 'burst' || review.id.startsWith('floor-paint')) {
    actions.commands.push(
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'standin', count: 30, radius: 2 },
    );
  }
  if (review.id === 'combo-effects') {
    actions.commands.push(
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'standin', count: 4, radius: 3 },
      { type: 'spawn_enemy', kind: 'enforcer', count: 4, radius: 3 },
    );
  }
  actions.commands.push(...(SKILL_REVIEW_FIGHT[review.id] ?? []), ...carriedReviewFight(review.id));
  actions.commands.push(...prepareTraceReview(review, sim.world.get(Inventory)));
  // A partner's Zone is loaded at the level of the review already.
  if (review.level > 1 && !review.id.startsWith('partner-'))
    actions.commands.push({ type: 'level_up', levels: review.level - 1 });
  if (review.weapon !== 'halberd' && !('model' in review))
    actions.commands.push({ type: 'spawn_item', tier: 2, weaponClass: review.weapon, equip: true });
  // Zone 0 starts with no stims. The sandbox heal would grant a full stack.
  if (!('zone' in review)) actions.commands.push({ type: 'full_heal' });
  localSession(sim).stepFrame(actions);
  if (review.id === 'combo-effects') {
    ailEveryEnemy(sim);
    // The weapon grants the four skills that build up ailments.
    const weapon = sim.world.get(Inventory)?.equipped.weapon;
    if (!weapon) throw Error('Missing review weapon');
    weapon.grantedSkills = [...COMBO_SKILLS];
    localSession(sim).stepFrame({
      ...noActions(),
      commands: COMBO_SKILLS.map((skillId, slot) => ({ type: 'assign_skill' as const, slot, skillId })),
    });
  }
  if (review.id === 'support-roles') placeSupportReview(sim);
  if (review.id.startsWith('partner-')) stagePartnerReview(sim, review.id);
  prepareSkillReview(sim, review.id);
  prepareRelicReview(sim, review);
  prepareComboReview(sim, review.id);
  prepareTacticalReview(sim, review.id);
  prepareStreakReview(sim, review.id);
  prepareFigureReview(sim, review.id);
  prepareBossReview(sim, review.id);
  prepareEntranceReview(sim, review.id);
  prepareReactionReview(sim, review, sim.world.get(Inventory));
  const spot =
    'point' in review
      ? spotNearPoint(sim)
      : review.id === 'light-walls' || review.id === 'generated-media'
        ? spotBeforeLightWall(sim)
        : review.id === 'idle-wander'
          ? spotBeforeIdlePack(sim)
          : review.id === 'prism-burn'
            ? spotBeforeBeam(sim)
            : review.id.startsWith('operators-at-work')
              ? spotBeforeOperator(sim)
              : isReplayReview(review)
                ? stageReplayReview(sim, review.id)
                : (spotForUncanny(sim, review) ??
                  spotBeforeInspector(sim, review.id) ??
                  spotAmongTowers(sim, review.id) ??
                  spotBehindWall(sim, review.id) ??
                  spotBesideLitter(sim, review.id) ??
                  spotBeforePeople(sim, review.id) ??
                  spotBesideLandmark(sim, review.id) ??
                  spotAmongObjects(sim, review.id) ??
                  spotInTheOpen(sim, review.id) ??
                  spotBeforeExhibit(sim, review.id) ??
                  spotBeforePicture(sim, review.id) ??
                  spotBeforeTerminal(sim, review.id) ??
                  spotBesideService(sim, review.id) ??
                  spotBeforeFault(sim, review.id) ??
                  prepareOutpostReview(sim, review, sim.world.get(Inventory)));
  if (spot) {
    const hero = sim.world.queryFirst(Player, Position);
    hero?.set(Position, spot);
    hero?.set(PrevPosition, spot);
  }
  if (review.id === 'arsenal-support') lineUpSupport(sim);
  if (review.id.startsWith('ranks-')) lineUpRanks(sim);
  prepareInkReview(sim, review.id);
  layUncanny(sim, sim.world.get(Inventory), review);
  layFloorReview(sim, sim.world.get(Inventory), review);
  prepareLowWallReview(sim, review.id);
  prepareMotionReview(sim, review.id);
  if (review.id === 'health') {
    const hero = sim.world.queryFirst(Player, Health);
    const health = hero?.get(Health);
    if (!hero || !health) throw Error('Missing review health');
    hero.set(Health, { ...health, hp: Math.ceil(health.max / 4) });
  }
  if ('room' in review) {
    const room = sim.level.rooms.find((r) => r.id === review.room);
    const hero = sim.world.queryFirst(Player, Position);
    if (!room || !hero) throw Error('Missing review chamber');
    const c = rectCenter(room);
    const at = hexToWorld(c.x, c.y);
    hero.set(Position, at);
    hero.set(PrevPosition, at);
  }
  if ('hazard' in review) {
    const hazard = readLateZoneHazards(sim)?.hazards[0];
    const hero = sim.world.queryFirst(Player, Position);
    if (!hazard || !hero) throw Error(`No review position in ${review.hazard}`);
    const at = { x: hazard.x, z: hazard.z };
    hero.set(Position, at);
    hero.set(PrevPosition, at);
  }
}
