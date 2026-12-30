/** How far a warning stands above a full fight (openspec/changes/dynamic-sound-effects). */
import { expect, test } from 'vitest';
import { SOUNDS } from '../../src/engine/audio/sounds';
import { createRig, decibel, energy, listenerAt, mixOf, RATE, type Rig, spectrum } from './soundRig';

const WARNINGS = [
  'telegraph',
  'telegraph_standin',
  'telegraph_drone',
  'telegraph_enforcer',
  'telegraph_heretic',
  'telegraph_runner',
  'telegraph_understudy',
  'vent_warning',
  'heat_warning',
  'heat_alarm',
  'power_sag',
  'inspector_warn',
  'bossArrivalKlaxon',
];
const AT = 4;
const SECONDS = 8;

/** A room full of enemies: several hits, shots and deaths in every tenth of a second, and explosions. */
function fight(rig: Rig): void {
  const often = ['swing_halberd', 'hit', 'shot', 'hit', 'step', 'death', 'splat'];
  let n = 0;
  for (let i = 0; i < SECONDS * 20; i++)
    rig.at(i * 0.05, () => {
      const listener = listenerAt(i * 3);
      for (let k = 0; k < 3; k++, n++)
        rig.engine.play(often[n % often.length] as string, listener, (n % 9) - 4, (n % 5) - 2);
      if (i % 12 === 0) rig.engine.play('explosion', listener, 3, -2);
      rig.engine.update(listener, mixOf({ health: 0.2, friction: 1, combat: 1, bossDistance: 8 }), 0.05);
    });
}

async function heard(part: { fight: boolean; warning?: string; silent?: boolean }): Promise<Float32Array> {
  const rig = await createRig({
    seconds: SECONDS,
    tier: 'high',
    place: 'synaptic_cortex',
    recorded: true,
    // The ambience belongs to the rest, not to the warning.
    ambience: part.fight ? 1 : 0,
  });
  const settled = mixOf({ health: 0.2, friction: 1, combat: 1, bossDistance: 8 });
  rig.at(0, () => rig.engine.settle(listenerAt(0), settled));
  if (part.fight) fight(rig);
  const { warning } = part;
  if (warning) rig.at(AT, () => expect(rig.engine.play(warning, listenerAt(AT * 60), 4, 0)).toBe(true));
  // A silent warning takes the same way through the engine, so only what it does to the rest is left.
  const def = warning ? SOUNDS[warning] : undefined;
  const gain = def?.gain ?? 0;
  if (def && part.silent) def.gain = 0;
  const [left, right] = (await rig.render()) as [Float32Array, Float32Array];
  if (def) def.gain = gain;
  rig.engine.dispose();
  return left.map((v, i) => (v + (right[i] as number)) / 2);
}

/** The octave that holds most of a sound, and the stretch in which it is heard. */
function place(signal: Float32Array) {
  let peak = 0;
  for (const v of signal) peak = Math.max(peak, Math.abs(v));
  const loud = (v: number) => Math.abs(v) > peak * 0.1;
  const from = signal.findIndex(loud) / RATE;
  const to = (signal.findLastIndex(loud) + 1) / RATE;
  const s = spectrum(signal, from, to);
  let low = 63;
  let best = 0;
  for (let f = 63; f < 8000; f *= 2 ** (1 / 6)) {
    const e = energy(s, f, f * 2);
    if (e > best) [best, low] = [e, f];
  }
  return { from, to, low, high: low * 2, power: best };
}

// Scenario: Warning in a fight
// Before the world made room for warnings they stood at -12 to +0.4 dB.
test('a warning in a crowded fight with all effects is at least 3 dB above the rest in its band', async () => {
  const margins: Record<string, number> = {};
  for (const warning of WARNINGS) {
    const own = place(await heard({ fight: false, warning }));
    const rest = await heard({ fight: true, warning, silent: true });
    const others = energy(spectrum(rest, own.from, own.to), own.low, own.high);
    margins[warning] = Number(decibel(own.power / others).toFixed(1));
    console.log(`${warning}: ${own.low.toFixed(0)}-${own.high.toFixed(0)} Hz, ${margins[warning]} dB`);
  }
  for (const [warning, margin] of Object.entries(margins))
    expect.soft(margin, warning).toBeGreaterThanOrEqual(3);
}, 240_000);
