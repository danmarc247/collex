/**
 * Recorded effect sounds: which files belong to a sound of `SOUNDS`, and how they are played. Pure data.
 * How to add one: `assets-src/sounds/README.md`. Limits per group: `scripts/sound/check.py`.
 */

import { COMBAT_SAMPLES } from './combat.data.ts';
import { DROP_SAMPLES } from './drops.data.ts';
import { ENTRANCE_SAMPLES } from './entrance.data.ts';
import { SIGNAL_SAMPLES } from './signal.data.ts';
import type { SampleDef, SampleScope } from './types.ts';
import { WORLD_SAMPLES } from './world.data.ts';

export type { SampleDef, SampleGroup, SampleScope } from './types.ts';
export const SAMPLES: Readonly<Record<string, SampleDef>> = {
  ...DROP_SAMPLES,
  ...COMBAT_SAMPLES,
  ...WORLD_SAMPLES,
  ...ENTRANCE_SAMPLES,
  ...SIGNAL_SAMPLES,
  // In the 30-enemy test the recorded runner was masked in its own band.
  ...(WORLD_SAMPLES.telegraph_runner
    ? { telegraph_runner: { ...WORLD_SAMPLES.telegraph_runner, reviewOnly: true } }
    : {}),
};

/** Files are named in snake case: `exitOpen` plays `exit_open_1.ogg`. */
export const sampleFile = (name: string, def: SampleDef, variant: number): string =>
  `assets/sounds/${def.group}/${name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}_${variant}.ogg`;

/** All files of one scope, for downloads ahead of time and for the size check. */
export function sampleFiles(scope: SampleScope, table = SAMPLES): string[] {
  return Object.entries(table).flatMap(([name, def]) =>
    def.scope === scope && !def.reviewOnly
      ? Array.from({ length: def.variants }, (_, i) => sampleFile(name, def, i + 1))
      : [],
  );
}

type Packs = Partial<Record<SampleScope, string>>;
declare const __SOUND_PACKS__: Packs;
export const SOUND_PACKS: Packs = typeof __SOUND_PACKS__ === 'undefined' ? {} : __SOUND_PACKS__;

export function sampleDownloads(scope: SampleScope, packs = SOUND_PACKS) {
  const pack = packs[scope];
  return pack ? [pack] : sampleFiles(scope);
}
