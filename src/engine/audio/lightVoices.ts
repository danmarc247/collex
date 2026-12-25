import type { LevelLight } from '../../shared/worldVocab';
import { calmFlickerLevel, flickerLevel, flickerStruck } from '../flicker';
import type { ListenerState } from './api';
import type { LightVoice } from './audioGraph';
import { AUDIO_TUNING as T } from './layers';
import { LIGHT_HUMS, lightIsHeard } from './sounds/lights';
import { attenuation, panFor } from './spatial';

/** Keep only the nearest audible lights. The result belongs to this selector until its next call. */
export class NearestLights {
  private readonly ids: number[] = [];
  private readonly distances = new Float64Array(T.lightVoices);
  select(lights: readonly LevelLight[], x: number, z: number): readonly number[] {
    const { ids, distances } = this;
    let count = 0;
    const { lightRadius, lightVoices } = T;
    const heard = lightIsHeard;
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      if (!light || !heard(light)) continue;
      const dx = light.x - x,
        dz = light.z - z;
      if (Math.abs(dx) >= lightRadius || Math.abs(dz) >= lightRadius) continue;
      const d = Math.hypot(dx, dz);
      if (!(d < lightRadius)) continue;
      // Ascending source order breaks distance ties. Never displace an equal earlier light.
      let at = count;
      while (at > 0 && d < (distances[at - 1] as number)) at--;
      if (at === lightVoices) continue;
      for (let j = Math.min(count, lightVoices - 1); j > at; j--) {
        ids[j] = ids[j - 1] as number;
        distances[j] = distances[j - 1] as number;
      }
      ids[at] = i;
      distances[at] = d;
      if (count < lightVoices) count++;
    }
    ids.length = count;
    return ids;
  }
}

const PARAM_EPS = 1e-4;
function paramChanged(next: number, last: number): boolean {
  return Number.isNaN(last) || Math.abs(next - last) > PARAM_EPS;
}

export class LightVoices {
  private readonly nearest = new NearestLights();
  private readonly lastBuzz: Float64Array;
  private readonly lastCrackle: Float64Array;
  private readonly lastPan: Float64Array;
  private lights: readonly LevelLight[] = [];
  private lightTimer = 0;
  private lastLightTick = -1;

  constructor(
    private readonly context: BaseAudioContext,
    private readonly lightVoices: readonly LightVoice[],
    private readonly tink: (listener: ListenerState, x: number, z: number) => boolean,
  ) {
    const n = lightVoices.length;
    this.lastBuzz = new Float64Array(n).fill(Number.NaN);
    this.lastCrackle = new Float64Array(n).fill(Number.NaN);
    this.lastPan = new Float64Array(n).fill(Number.NaN);
  }
  setScene(lights: readonly LevelLight[]) {
    this.lights = lights;
    this.lightTimer = Number.POSITIVE_INFINITY;
    this.lastLightTick = -1;
    for (let i = 0; i < this.lightVoices.length; i++) this.releaseLight(this.lightVoices[i] as LightVoice, i);
  }
  update(listener: ListenerState, dt: number, now: number, muted = false): void {
    if (muted) {
      for (let i = 0; i < this.lightVoices.length; i++) {
        const v = this.lightVoices[i] as LightVoice;
        if (paramChanged(0, this.lastBuzz[i] as number)) {
          this.lastBuzz[i] = 0;
          v.buzz.gain.setTargetAtTime(0, now, 0.04);
        }
        if (paramChanged(0, this.lastCrackle[i] as number)) {
          this.lastCrackle[i] = 0;
          v.crackle.gain.setTargetAtTime(0, now, 0.04);
        }
      }
      this.lastLightTick = listener.tick;
      return;
    }
    this.lightTimer += dt;
    if (this.lightTimer >= T.lightReassign) {
      this.lightTimer = 0;
      this.assignLights(listener);
    }
    const tick = listener.tick;
    const from =
      this.lastLightTick < 0 || tick < this.lastLightTick ? tick : Math.max(this.lastLightTick + 1, tick - 5);
    let tinks = 0;
    for (let i = 0; i < this.lightVoices.length; i++) {
      const v = this.lightVoices[i] as LightVoice;
      const light = v.light >= 0 ? this.lights[v.light] : undefined;
      if (!light) continue;
      const hum = LIGHT_HUMS[light.kind];
      const dx = light.x - listener.x;
      const dz = light.z - listener.z;
      const d = Math.hypot(dx, dz);
      const att = attenuation(d, 2, T.lightRadius);
      const level = (listener.reduceFlashing ? calmFlickerLevel : flickerLevel)(light.flicker, v.light, tick);
      const transient = Math.min(1, Math.abs(level - v.prev) * 2);
      v.prev = level;
      const buzz = hum.level * att * level;
      const crackle = att * (hum.crackle * transient + hum.bed);
      const pan = panFor(dx, dz, listener.azimuth);
      if (paramChanged(buzz, this.lastBuzz[i] as number)) {
        this.lastBuzz[i] = buzz;
        v.buzz.gain.setTargetAtTime(buzz, now, 0.006);
      }
      if (paramChanged(crackle, this.lastCrackle[i] as number)) {
        this.lastCrackle[i] = crackle;
        v.crackle.gain.setTargetAtTime(crackle, now, 0.004);
      }
      if (paramChanged(pan, this.lastPan[i] as number)) {
        this.lastPan[i] = pan;
        v.pan.pan.setTargetAtTime(pan, now, 0.05);
      }
      if (d < 14 && tick !== this.lastLightTick && !listener.reduceFlashing) {
        for (let t = from; t <= tick && tinks < 2; t++) {
          if (flickerStruck(light.flicker, v.light, t) && this.tink(listener, light.x, light.z)) tinks++;
        }
      }
    }
    this.lastLightTick = tick;
  }

  private assignLights(listener: ListenerState): void {
    const want = this.nearest.select(this.lights, listener.x, listener.z);
    for (let i = 0; i < this.lightVoices.length; i++) {
      const v = this.lightVoices[i] as LightVoice;
      if (v.light >= 0 && !want.includes(v.light)) this.releaseLight(v, i);
    }
    for (const i of want) {
      if (this.lightVoices.some((v) => v.light === i)) continue;
      const v = this.lightVoices.find((x) => x.light < 0);
      const light = this.lights[i];
      if (!v || !light) break;
      const hum = LIGHT_HUMS[light.kind];
      const now = this.context.currentTime;
      v.light = i;
      v.prev = 1;
      v.osc1.type = hum.wave;
      v.osc1.frequency.setValueAtTime(hum.freq * (0.995 + 0.01 * ((i * 0.618) % 1)), now);
      v.osc2.frequency.setValueAtTime(hum.partial || hum.freq, now);
      v.osc2Gain.gain.setValueAtTime(hum.partial ? 0.5 : 0, now);
      v.filter.type = hum.filter.type;
      v.filter.frequency.setValueAtTime(hum.filter.freq, now);
      v.filter.Q.setValueAtTime(hum.filter.q ?? Math.SQRT1_2, now);
    }
  }

  private releaseLight(v: LightVoice, i: number): void {
    v.light = -1;
    const now = this.context.currentTime;
    if (paramChanged(0, this.lastBuzz[i] as number)) {
      this.lastBuzz[i] = 0;
      v.buzz.gain.setTargetAtTime(0, now, 0.05);
    }
    if (paramChanged(0, this.lastCrackle[i] as number)) {
      this.lastCrackle[i] = 0;
      v.crackle.gain.setTargetAtTime(0, now, 0.05);
    }
  }
}
