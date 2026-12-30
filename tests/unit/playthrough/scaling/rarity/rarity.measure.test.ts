/**
 * Boss times, survival and useful finds per tier table. Opt-in, one slice per process:
 * `node scripts/rarity-sim.ts` starts the slices side by side and prints the tables.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'vitest';
import { WEAPON_CLASSES, type WeaponClass } from '../../../../../src/sim/items';
import type { Arm } from './arms';
import { measureSlice } from './slice';

const [weapon, seed] = (process.env.RARITY_SLICE ?? '').split(':');

test.skipIf(!seed)(`rarity slice ${weapon} ${seed}`, { timeout: 15 * 60_000 }, () => {
  if (!WEAPON_CLASSES.includes(weapon as WeaponClass)) throw new Error(`unknown weapon class ${weapon}`);
  const arms = (process.env.RARITY_ARMS ?? 'current').split(',') as Arm['id'][];
  const out = resolve(process.env.RARITY_OUT ?? 'test-results/rarity');
  mkdirSync(out, { recursive: true });
  const slice = measureSlice(weapon as WeaponClass, Number(seed), arms, process.env.RARITY_FIGHTS !== '0');
  writeFileSync(resolve(out, `${weapon}-${seed}.json`), JSON.stringify(slice));
});
