/**
 * What the people of Outposts III to V say on arrival and after each cleared Zone. The talks at the
 * gate, which sign the way on, are in outpostGateBeats.ts; Outposts I and II have their own tables.
 */
import { getSectorModule } from '../content/registry';
import type { Sim } from '../world/sim';
import { postStoryNpcId } from './postStoryCast';

/** A talk by the name its knot ends with, and the Zone it waits for. */
type Talk = readonly [suffix: string, zone?: string];
type Station = 'merchant' | 'gaffer' | 'supervisor' | 'proptable' | 'dubbing' | 'vending';

export interface OutpostTalk {
  /** Remembered in the save. */
  readonly id: string;
  readonly inkKnot: string;
}

const ARRIVAL: Talk = ['arrival'];

/** By hub depth and station, in the order they are told. */
export const OUTPOST_TALKS: Readonly<Record<number, Readonly<Partial<Record<Station, readonly Talk[]>>>>> = {
  2: {
    gaffer: [ARRIVAL, ['bloom_clear', 'bloom_gallery'], ['prism_clear', 'polarized_prism']],
    merchant: [ARRIVAL, ['triptych_clear', 'triptych_monolith']],
    supervisor: [ARRIVAL, ['bloom_clear', 'bloom_gallery'], ['triptych_clear', 'triptych_monolith']],
    proptable: [['bloom_clear', 'bloom_gallery']],
    dubbing: [['triptych_clear', 'triptych_monolith']],
  },
  3: {
    gaffer: [ARRIVAL, ['void_clear', 'white_void'], ['frost_clear', 'frost_monolith']],
    merchant: [ARRIVAL, ['vellum_clear', 'schematic_vellum']],
    supervisor: [ARRIVAL, ['void_clear', 'white_void'], ['vellum_clear', 'schematic_vellum']],
    proptable: [['void_clear', 'white_void']],
    dubbing: [['vellum_clear', 'schematic_vellum']],
    vending: [['frost_clear', 'frost_monolith']],
  },
  4: {
    gaffer: [ARRIVAL, ['abyss_clear', 'astrolabe_abyss'], ['cortex_clear', 'synaptic_cortex']],
    merchant: [ARRIVAL, ['abyss_clear', 'astrolabe_abyss']],
    supervisor: [ARRIVAL, ['web_clear', 'splintered_web']],
    proptable: [['web_clear', 'splintered_web']],
    dubbing: [
      ['web_clear', 'splintered_web'],
      ['cortex_clear', 'synaptic_cortex'],
    ],
    vending: [['abyss_clear', 'astrolabe_abyss']],
  },
};

/** Told in order, the arrival first, so nobody welcomes the player after a report. */
export function outpostTalkAt(
  hubDepth: number,
  station: string,
  cleared: readonly string[],
  seen: ReadonlySet<string>,
): OutpostTalk | null {
  const outpost = OUTPOST_TALKS[hubDepth];
  if (!outpost || !Object.hasOwn(outpost, station)) return null;
  const person = postStoryNpcId(station, hubDepth);
  for (const [suffix, zone] of outpost[station as Station] ?? []) {
    const knot = `${person}_${suffix}`;
    if (!seen.has(knot) && (zone === undefined || cleared.includes(zone))) return { id: knot, inkKnot: knot };
  }
  return null;
}

/** The talk that waits at `station` of this outpost, or null. */
export function nextOutpostTalk(
  sim: Sim,
  hubDepth: number,
  station: string,
  seen: ReadonlySet<string>,
): OutpostTalk | null {
  if (!OUTPOST_TALKS[hubDepth]) return null;
  const cleared = getSectorModule(`sector${hubDepth + 1}`)?.getHudSummary(sim).clearedZones ?? [];
  return outpostTalkAt(hubDepth, station, cleared, seen);
}
