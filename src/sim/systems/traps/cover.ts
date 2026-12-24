import { createRng, deriveSeed } from '../../core';
import { round4 } from '../../math/rounding';
import { Paint } from '../../world/events';
import { SECTOR_HAZARD_SCALES } from './tuning.data';
import type { DebrisPiece, DestructibleCover, TrapLootEntry, TrapSimState } from './types';

function generateCoverDebris(seed: number, cover: DestructibleCover): DebrisPiece[] {
  const rng = createRng(deriveSeed(seed, `debris:${cover.id}`));
  const pieces: DebrisPiece[] = [];
  for (let i = 0; i < cover.debrisCount; i++) {
    const angle = (Math.PI * 2 * i) / cover.debrisCount + rng.range(-0.25, 0.25);
    const speed = rng.range(2.4, 6.2);
    pieces.push({
      index: i,
      vx: round4(Math.cos(angle) * speed),
      vy: round4(rng.range(2.0, 5.5)),
      vz: round4(Math.sin(angle) * speed),
      spin: round4(rng.range(-8, 8)),
      scale: round4(rng.range(0.25, 0.65)),
    });
  }
  return pieces;
}

function rollCoverLoot(seed: number, cover: DestructibleCover): TrapLootEntry[] {
  if (cover.lootTable === 'none') return [];
  const rng = createRng(deriveSeed(seed, `loot:${cover.id}`));
  const mult = SECTOR_HAZARD_SCALES[cover.sector].hpMult;
  const drops: TrapLootEntry[] = [];

  if (cover.lootTable === 'crate') {
    drops.push({ what: 'scrip', amount: Math.round(rng.int(4, 10) * mult) });
  } else if (cover.lootTable === 'industrial') {
    drops.push({ what: 'scrip', amount: Math.round(rng.int(8, 18) * mult) });
    if (rng.chance(0.35)) {
      drops.push({ what: 'tape', amount: 1 });
    }
  } else if (cover.lootTable === 'vault') {
    drops.push({ what: 'scrip', amount: Math.round(rng.int(16, 32) * mult) });
    if (rng.chance(0.5)) {
      drops.push({ what: 'tape', amount: rng.int(1, 2) });
    }
    if (rng.chance(0.25)) {
      drops.push({ what: 'stim', amount: 1 });
    }
  }
  return drops;
}

export interface DamageCoverResult {
  readonly destroyed: boolean;
  readonly shatteredNow: boolean;
  readonly hpBefore: number;
  readonly hpAfter: number;
}

/** Applies damage to a destructible cover object, handling shatter thresholds and destruction drops. */
export function damageCover(state: TrapSimState, coverId: string, amount: number): DamageCoverResult {
  const cover = state.covers.find((c) => c.id === coverId);
  if (!cover || cover.integrity === 'destroyed' || amount <= 0) {
    return {
      destroyed: cover?.integrity === 'destroyed',
      shatteredNow: false,
      hpBefore: cover?.hp ?? 0,
      hpAfter: cover?.hp ?? 0,
    };
  }

  const hpBefore = cover.hp;
  const wasShattered = cover.integrity === 'shattered';
  cover.hp = Math.max(0, round4(cover.hp - amount));
  const hpAfter = cover.hp;

  let shatteredNow = false;
  let destroyed = false;

  if (hpAfter <= 0) {
    cover.integrity = 'destroyed';
    cover.solid = false;
    cover.blocksLos = false;
    cover.blocksProjectiles = false;
    destroyed = true;
  } else if (hpAfter <= cover.shatterThreshold) {
    cover.integrity = 'shattered';
    shatteredNow = !wasShattered;
  } else {
    cover.integrity = 'damaged';
  }

  state.events.push({
    type: 'coverDamaged',
    coverId: cover.id,
    damage: round4(amount),
    hpRemaining: hpAfter,
    maxHp: cover.maxHp,
    integrity: cover.integrity,
  });

  if (shatteredNow) {
    state.events.push({
      type: 'coverShattered',
      coverId: cover.id,
      x: cover.x,
      z: cover.z,
      hpRemaining: hpAfter,
      shatterThreshold: cover.shatterThreshold,
    });
  }

  if (destroyed) {
    state.events.push({
      type: 'coverDestroyed',
      coverId: cover.id,
      tier: cover.tier,
      x: cover.x,
      z: cover.z,
    });

    const pieces = generateCoverDebris(state.seed, cover);
    state.events.push({
      type: 'debrisDispersed',
      coverId: cover.id,
      x: cover.x,
      z: cover.z,
      pieces,
    });

    if (cover.paintDrop !== null && cover.paintDrop !== Paint.NONE) {
      state.events.push({
        type: 'paintDrop',
        sourceId: cover.id,
        x: cover.x,
        z: cover.z,
        radius: round4(cover.radius * 2.2),
        paint: cover.paintDrop,
      });
    }

    const drops = rollCoverLoot(state.seed, cover);
    if (drops.length > 0) {
      state.events.push({
        type: 'lootDrop',
        sourceId: cover.id,
        x: cover.x,
        z: cover.z,
        drops,
      });
    }
  }

  return { destroyed, shatteredNow, hpBefore, hpAfter };
}
