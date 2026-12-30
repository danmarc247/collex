/** Fades the ambience layers towards their targets, starts and stops them, and keeps their number bounded. */
import type { AmbienceVoices, LayerVoice } from './ambienceVoices';
import * as L from './layers';
import { panFor } from './spatial';

const T = L.AUDIO_TUNING;

export class LayerMixer {
  private readonly voices = new Map<string, LayerVoice>();
  private readonly lastPan = new Map<string, number>();
  private readonly chosen = new Set<string>();

  constructor(private readonly ambience: AmbienceVoices) {}

  get size(): number {
    return this.voices.size;
  }

  step(
    targets: Record<string, number>,
    scratch: string[],
    azimuth: number,
    dt: number,
    now: number,
    force: boolean,
  ): void {
    const chosen = this.chosen;
    chosen.clear();
    const top = L.chooseRunning(targets, T.maxLayers, scratch);
    for (let i = 0; i < top.length; i++) chosen.add(top[i] as string);
    const k = 1 - Math.exp(-dt / T.layerTau);
    for (const def of L.LAYERS) {
      const target = chosen.has(def.id) ? (targets[def.id] ?? 0) : 0;
      let v = this.voices.get(def.id);
      if (!v) {
        if (target <= 0) continue;
        v = this.ambience.startLayer(def, now);
        this.voices.set(def.id, v);
      }
      v.current += (target - v.current) * k;
      if (target === 0 && v.current < T.silent) {
        this.drop(def.id, v);
        continue;
      }
      if (Math.abs(v.current - v.applied) > 1e-4 || force) {
        v.applied = v.current;
        v.out.gain.setTargetAtTime(v.current * def.recipe.level, now, force ? 0.001 : 0.05);
      }
      if (v.panner && def.bearing !== undefined) {
        const pan = panFor(Math.cos(def.bearing) * 10, Math.sin(def.bearing) * 10, azimuth);
        const lp = this.lastPan.get(def.id);
        if (force || lp === undefined || Math.abs(pan - lp) > 1e-4) {
          this.lastPan.set(def.id, pan);
          v.panner.pan.setTargetAtTime(pan, now, 0.1);
        }
      }
      if (def.recipe.kind === 'grains') this.ambience.scheduleGrains(v, def.recipe, now);
    }
    if (this.voices.size > T.maxLayers + 6) {
      const spare = [...this.voices.values()]
        .filter((v) => !chosen.has(v.def.id))
        .sort((a, b) => a.current - b.current);
      for (const v of spare.slice(0, this.voices.size - T.maxLayers - 6)) this.drop(v.def.id, v);
    }
  }

  audible(): string[] {
    return [...this.voices].flatMap(([id, v]) => (v.current > T.audible ? [id] : [])).sort();
  }

  grains(): number {
    let n = 0;
    for (const v of this.voices.values()) n += v.grains.size;
    return n;
  }

  dispose(): void {
    for (const v of this.voices.values()) this.ambience.stopLayer(v);
    this.voices.clear();
    this.lastPan.clear();
  }

  private drop(id: string, v: LayerVoice): void {
    this.ambience.stopLayer(v);
    this.voices.delete(id);
    this.lastPan.delete(id);
  }
}
