/**
 * A fixed fight for comparing one relic with a calibrated peer of the same slot. Both sides wear the same
 * plain gear and meet the same seeded enemies; only the item under test differs. Losses are read from the
 * events and healed at once, so every trial lasts equally long.
 */
import type { Entity } from 'koota';
import { createRng, deriveSeed } from '../../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { BASE_BY_ID, generateItem, ITEM_SLOTS, type Item, type ItemSlot } from '../../../src/sim/items';
import type { RelicDef } from '../../../src/sim/items/flavor';
import type { WeaponClass } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { type AilmentSimEvent, applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { inventory, must } from '../../../src/sim/systems/internal';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Inventory, Player, Position, PrevPosition, Run } from '../../../src/sim/world/traits';

export const TRIAL = { level: 24, steps: 3600, alive: 16, peerCalibration: 5, foeHealth: 5000 } as const;

const BASE_OF: Record<Exclude<ItemSlot, 'weapon'>, string> = {
  head: 'ranging_optic',
  chest: 'utility_coat',
  gloves: 'work_grips',
  boots: 'rubber_treads',
  lanyard: 'press_credentials',
};
export const WEAPON_BASE = {
  halberd: 'conduit_halberd',
  baton: 'shock_baton',
  shotgun: 'pneumatic_shotgun',
  rifle: 'telephoto_rifle',
} as const satisfies Partial<Record<WeaponClass, string>>;
export type TrialWeapon = keyof typeof WEAPON_BASE;

export interface TrialResult {
  /** Damage to enemies, damage taken and energy spent, each per second. */
  readonly dealt: number;
  readonly taken: number;
  readonly energySpent: number;
  readonly kills: number;
}

/** An epic item without its effect: what the slot gives when no rule changes. */
export function plainEpic(base: string, seed: number, calibration = 0): Item {
  const kind = must(BASE_BY_ID.get(base)).kind;
  const relic: RelicDef = { name: 'Peer', base, effect: 'missed_mark', flavor: '' };
  const item = generateItem(createRng(seed), { nextId: 1 }, { kind, tier: 4, level: TRIAL.level, relic });
  item.effects = [];
  item.calibration = calibration;
  item.grantedSkills = [];
  return item;
}

/** The relic with the same rolls as its peer. `make` can change the item (fewer affixes). */
export function relicItem(relic: RelicDef, seed: number, make: (item: Item) => void = () => {}): Item {
  const item = plainEpic(relic.base, seed);
  item.effects = [relic.effect];
  make(item);
  return item;
}

function dress(sim: SimInternal, weapon: TrialWeapon, seed: number, tested: Item): void {
  const inv = inventory(sim.world);
  for (const slot of ITEM_SLOTS) {
    const base = slot === 'weapon' ? WEAPON_BASE[weapon] : BASE_OF[slot];
    inv.equipped[slot] = plainEpic(base, deriveSeed(seed, slot));
  }
  inv.equipped[tested.kind as ItemSlot] = tested;
  ITEM_SLOTS.forEach((slot, i) => {
    must(inv.equipped[slot]).id = 1000 + i;
  });
  // Burn and then cold: the pair sets off combos.
  must(inv.equipped.weapon).grantedSkills = ['blood_orbit', 'zero_hour'];
  sim.world.set(Inventory, inv);
  refreshStats(sim);
}

/** `seen` counts events by type, relics and combos by name. */
export function relicTrial(
  seed: number,
  weapon: TrialWeapon,
  tested: Item,
  seen: Record<string, number> = {},
): TrialResult {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  try {
    sim.world.set(Run, { ...must(sim.world.get(Run)), level: TRIAL.level, xp: 0 });
    dress(sim, weapon, seed, tested);
    const rng = createRng(deriveSeed(seed, 'relic-trial'));
    const pe = must(sim.player);
    const melee = weapon === 'halberd' || weapon === 'baton';
    let dealt = 0;
    let taken = 0;
    let energySpent = 0;
    let kills = 0;
    let energy = must(pe.get(Player)).energy;
    let pack = 500;
    /** Health left per enemy, so that overkill does not count as damage. */
    const left = new Map<number, number>();
    const fresh: Entity[] = [];
    const full = must(pe.get(Health)).max;
    pe.set(Health, { hp: full, max: full });
    for (let i = 0; i < TRIAL.steps; i++) {
      const at = must(pe.get(Position));
      const foes = [...sim.world.query(Enemy, Position)] as Entity[];
      for (let n = foes.length; n < TRIAL.alive; n++) {
        const a = rng.range(0, Math.PI * 2);
        const d = rng.range(5, 8);
        const spot = { x: 12 + Math.sin(a) * d, z: 12 + Math.cos(a) * d };
        const kind = rng.pick(['standin', 'enforcer', 'drone', 'runner'] as const);
        const o = { pack: pack++, elite: rng.chance(0.08), level: TRIAL.level, awake: true, guard: false };
        fresh.push(spawnEnemy(sim, kind, spot.x, spot.z, o));
      }
      let near: { x: number; z: number; d: number } | null = null;
      for (const e of foes) {
        const p = must(e.get(Position));
        const d = Math.hypot(p.x - at.x, p.z - at.z);
        if (!near || d < near.d) near = { x: p.x, z: p.z, d };
      }
      const a = noActions();
      // Every 5 s the hero stands still for 1.2 s, runs a stretch, then fights again.
      const beat = i % 300;
      if (near) {
        const dx = (near.x - at.x) / (near.d || 1);
        const dz = (near.z - at.z) / (near.d || 1);
        a.aimX = near.x;
        a.aimZ = near.z;
        a.attack = near.d < (melee ? 3 : 12);
        const want = melee ? (near.d > 1.8 ? 1 : 0) : near.d < 4 ? -1 : near.d > 7 ? 1 : 0;
        if (beat >= 72 && beat < 150) {
          a.moveX = Math.sin(i / 60);
          a.moveZ = Math.cos(i / 60);
        } else if (beat >= 150) {
          a.moveX = dx * want;
          a.moveZ = dz * want;
        }
        if (i % 90 === 0 && near.d < 4) {
          a.dodge = true;
          a.moveX = -dz;
          a.moveZ = dx;
        }
        a.skill1 = i % 240 === 72;
        a.skill2 = i % 240 === 96;
      }
      // Floors of the late sectors burn the hero from time to time.
      if (i % 420 === 200) applyAilmentBuildup(sim, 'burn', 400, 'trial');
      if (i % 420 === 230) applyAilmentBuildup(sim, 'poison', 400, 'trial');
      // A shield fed by kills would hide what the hero lets through.
      const passives = getPassiveSkillsState(sim);
      passives.capacitorShield = 0;
      step(sim, a);
      // The first step gives a new enemy the health of its level; the trial wants fights that last.
      for (const foe of fresh.splice(0)) {
        const hp = TRIAL.foeHealth * (foe.get(Enemy)?.elite ? 3 : 1);
        if (foe.has(Health)) foe.set(Health, { hp, max: hp });
        left.set(foe as number, hp);
      }
      // Experience would change the level in the middle of the trial.
      sim.world.set(Run, { ...must(sim.world.get(Run)), xp: 0 });
      for (const ev of sim.events) {
        const hurt = ev.type === 'hit' && ev.player;
        const name =
          ev.type === 'relic'
            ? ev.effect
            : ev.type === 'ailmentCombo'
              ? ev.combo
              : hurt
                ? 'heroHit'
                : ev.type;
        seen[name] = (seen[name] ?? 0) + 1;
        if (ev.type === 'hit' && !ev.player) {
          const hp = left.get(ev.target) ?? 0;
          dealt += Math.min(hp, ev.amount);
          left.set(ev.target, Math.max(0, hp - ev.amount));
        } else if (ev.type === 'hit') taken += ev.amount;
        else if (ev.type === 'death') kills++;
        else {
          // step() adds the ailment events of the player under the wider type.
          const tick = ev as unknown as AilmentSimEvent;
          if (tick.type === 'ailmentTick') taken += tick.damage;
        }
      }
      const h = must(pe.get(Health));
      pe.set(Health, { hp: h.max, max: h.max });
      const now = must(pe.get(Player)).energy;
      if (now < energy) energySpent += energy - now;
      energy = now;
      const p = must(pe.get(Position));
      if (Math.hypot(p.x - 12, p.z - 12) > 9) {
        pe.set(Position, { x: 12, z: 12 });
        pe.set(PrevPosition, { x: 12, z: 12 });
      }
      if (getSkillLoadout(sim).slots[0].skillId === null) throw Error('Missing trial skill');
    }
    const seconds = TRIAL.steps / 60;
    return { dealt: dealt / seconds, taken: taken / seconds, energySpent: energySpent / seconds, kills };
  } finally {
    destroySim(sim);
  }
}

/** Relic against its calibrated peer over several seeds, as shares of the peer (1 = equal). */
export function compareWithPeer(
  relic: RelicDef,
  weapon: TrialWeapon,
  seeds: readonly number[],
  make?: (item: Item) => void,
): { dealt: number; taken: number; energySpent: number } {
  const sum = { dealt: [0, 0], taken: [0, 0], energySpent: [0, 0] };
  for (const seed of seeds) {
    const roll = deriveSeed(seed, 'tested');
    const mine = relicTrial(seed, weapon, relicItem(relic, roll, make));
    const peer = relicTrial(seed, weapon, plainEpic(relic.base, roll, TRIAL.peerCalibration));
    for (const key of ['dealt', 'taken', 'energySpent'] as const) {
      const pair = sum[key] as [number, number];
      pair[0] += mine[key];
      pair[1] += peer[key];
    }
  }
  const share = ([a, b]: number[]) => (b ? must(a) / b : 1);
  return { dealt: share(sum.dealt), taken: share(sum.taken), energySpent: share(sum.energySpent) };
}
