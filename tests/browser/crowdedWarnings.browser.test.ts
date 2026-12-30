/** openspec: generated-media, recorded-sounds "Warnings stay audible": every warning in a fight of 30 enemies. */
import { expect, test } from 'vitest';
import { COMBAT_SAMPLES } from '../../src/engine/audio/samples/combat.data';
import { WORLD_SAMPLES } from '../../src/engine/audio/samples/world.data';
import { SOUNDS } from '../../src/engine/audio/sounds';
import { createRig, decibel, energy, listenerAt, RATE, spectrum } from './soundRig';

const PLACES = [
  'corroded_noir',
  'ferrofluid_forge',
  'bloom_gallery',
  'schematic_vellum',
  'splintered_web',
] as const;
const ENEMIES = 30;
/** Seconds: the first enemy acts, and the warning sounds in the thick of it. `HEARD`: the longest warning. */
const FIGHT = 0.3;
const WARNING = FIGHT + 1;
const HEARD = 0.6;

const names = (table: object) => Object.keys(table) as string[];

async function render(place: string, sector: number, warning: string, warns: boolean) {
  const local = names(WORLD_SAMPLES).filter((name) => WORLD_SAMPLES[name]?.scope === `sector-${sector}`);
  const moves = local.filter((name) => /^move_|_move$/.test(name));
  const combat = names(COMBAT_SAMPLES);
  const hits = ['hit_armour_light', 'hit_shield_heavy', 'hit_flesh_crit'] as const;
  const rig = await createRig({
    seconds: Math.max(WARNING + HEARD, FIGHT + ENEMIES / 15 + 0.3),
    tier: 'mid',
    place,
    recorded: true,
    ambience: 0,
  });
  // Silent rather than left out, so that both mixes draw the same takes and pitches.
  const def = SOUNDS[warning];
  if (!def) throw new Error(`no sound ${warning}`);
  const { gain } = def;
  if (!warns) def.gain = 0;
  try {
    for (let i = 0; i < ENEMIES; i++) {
      const [at, radius] = [FIGHT + i / 15, 3 + (i % 7)];
      const [x, z] = [Math.cos(i * 2.4) * radius, Math.sin(i * 2.4) * radius];
      rig.at(at, () => {
        const listener = listenerAt((i + 1) * 4);
        rig.engine.play(moves[i % moves.length] ?? '', listener, x, z);
        rig.engine.play(combat[i % combat.length] ?? '', listener, x, z);
        rig.engine.play(hits[i % hits.length] ?? '', listener, x, z);
      });
    }
    rig.at(WARNING, () => rig.engine.play(warning, listenerAt(60), 1, 1));
    const [left] = await rig.render();
    return left as Float32Array;
  } finally {
    def.gain = gain;
    rig.engine.dispose();
  }
}

test.each(PLACES.map((place, i) => [i + 1, place] as const))(
  'Crowded fight: each warning of Sector %i stands 3 dB over 30 enemies in its own band',
  async (sector, place) => {
    const warnings = names(WORLD_SAMPLES).filter(
      (name) => WORLD_SAMPLES[name]?.scope === `sector-${sector}` && /^telegraph_|_telegraph$/.test(name),
    );
    expect(warnings.length).toBeGreaterThan(0);
    const low: string[] = [];
    for (const warning of warnings) {
      const bed = await render(place, sector, warning, false);
      const fight = await render(place, sector, warning, true);
      // No limiter in the rig, so what differs is the warning itself.
      const alone = fight.map((v, i) => v - (bed[i] as number));
      // Measured while it sounds: until it last reaches a tenth of its peak.
      const peak = alone.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      const until = (alone.findLastIndex((v) => Math.abs(v) > peak * 0.1) + 1) / RATE;
      const [a, b] = [alone, bed].map((s) => spectrum(s, WARNING, until)) as [
        ReturnType<typeof spectrum>,
        ReturnType<typeof spectrum>,
      ];
      // Its own band: the third of an octave that holds most of the warning.
      let [centre, most] = [0, 0];
      for (let f = 100; f < 12_000; f *= 2 ** (1 / 12)) {
        const found = energy(a, f * 2 ** (-1 / 6), f * 2 ** (1 / 6));
        if (found > most) [centre, most] = [f, found];
      }
      expect(most, `${warning} sounds`).toBeGreaterThan(0);
      const over = decibel(most / energy(b, centre * 2 ** (-1 / 6), centre * 2 ** (1 / 6)));
      if (!(over >= 3)) low.push(`${warning}: ${over.toFixed(2)} dB at ${centre.toFixed(0)} Hz`);
    }
    expect(low).toEqual([]);
  },
  60_000,
);
