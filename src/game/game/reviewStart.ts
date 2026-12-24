import { noActions } from '../../sim/actions';
import { placeSupportReview } from '../../sim/debugSupportRoles';
import { debugTravel } from '../../sim/debugTravel';
import { ACT5_RELIC_CATALOG } from '../../sim/enemies/act5CollapseRoster';
import { hexToWorld } from '../../sim/hex';
import { addItem, BASE_BY_ID, BASES, equip, generateItem, makeGem } from '../../sim/items';
import { ACTION_GEAR } from '../../sim/items/actionGear';
import { LevelBuilder, rectCenter } from '../../sim/level/builder';
import { Surface } from '../../sim/level/schema';
import { createRng } from '../../sim/rng';
import type { Sim } from '../../sim/sim';
import { ENEMY_AILMENT_IDS, getEnemyAilmentState } from '../../sim/systems/ailmentCombos';
import { setActiveChassisProfile } from '../../sim/systems/chassisProfiles';
import { enterLevel } from '../../sim/systems/flow';
import { ensureSector1State, setSector1Progress } from '../../sim/systems/flowState';
import type { SimInternal } from '../../sim/systems/internal';
import { readLateZoneHazards, setLateZoneHazards } from '../../sim/systems/lateZoneHazards';
import { makeSectorFiveRelic } from '../../sim/systems/sectorFiveRelics';
import { markZoneCleared } from '../../sim/systems/sectorProgress';
import { Enemy, Health, Inventory, Player, Position, PrevPosition } from '../../sim/traits';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';
import { deployZoneById, jumpToZone } from '../deployZone';
import { packItemTexts } from './reviewGear';
import { spotBeforeLightWall } from './reviewLightWall';
import { spotBeforeOperator } from './reviewOperators';
import { prepareOutpostReview } from './reviewOutpost';
import { spotNearPoint } from './reviewPoint';
import { packSectorRelics, RELIC_REVIEW_FIGHT } from './reviewRelics';
import { prepareSkillReview, SKILL_REVIEW_FIGHT } from './reviewSkills';
import { spotBeforeIdlePack } from './reviewWander';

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

export function prepareReview(sim: Sim, review: Review) {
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
      if (['Headcount', 'Blue Monday', 'Three Knocks'].includes(d.name)) equip(inv, item.id);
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
  if (review.id === 'sector-relics') {
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing review inventory');
    packSectorRelics(inv, review.seed, review.level);
    actions.commands.push(...RELIC_REVIEW_FIGHT);
  }
  if (review.id === 'white-boss-fight')
    actions.commands.push(
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 6 },
    );
  if (review.id === 'support-roles') actions.commands.push({ type: 'god_mode', on: true });
  if (review.id === 'burst') {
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
  actions.commands.push(...(SKILL_REVIEW_FIGHT[review.id] ?? []));
  if (review.level > 1) actions.commands.push({ type: 'level_up', levels: review.level - 1 });
  if (review.weapon !== 'halberd')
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
  prepareSkillReview(sim, review.id);
  const spot =
    'point' in review
      ? spotNearPoint(sim)
      : review.id === 'light-walls'
        ? spotBeforeLightWall(sim)
        : review.id === 'idle-wander'
          ? spotBeforeIdlePack(sim)
          : review.id.startsWith('operators-at-work')
            ? spotBeforeOperator(sim)
            : prepareOutpostReview(sim, review, sim.world.get(Inventory));
  if (spot) {
    const hero = sim.world.queryFirst(Player, Position);
    hero?.set(Position, spot);
    hero?.set(PrevPosition, spot);
  }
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
