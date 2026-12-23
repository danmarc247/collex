import type { FilterDef, GrainDef, LayerDef, Lfo, NoiseColor, Recipe, ZoneCharacter } from './layers';
import { createLfo } from './lfo';
import { range } from './spatial';
import { stopSafely } from './stopSafely';

export interface LayerVoice {
  def: LayerDef;
  out: GainNode;
  panner: StereoPannerNode | null;
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  grains: Set<AudioScheduledSourceNode>;
  current: number;
  applied: number;
  nextAt: number;
  burstLeft: number;
}

interface AmbienceGraph {
  readonly context: BaseAudioContext;
  readonly rnd: () => number;
  readonly noise: ReadonlyMap<NoiseColor, AudioBuffer>;
  readonly char: Readonly<ZoneCharacter>;
  readonly ambBus: GainNode;
  readonly ambRevIn: GainNode;
  readonly ambDelIn: GainNode;
}

/** Creates, schedules and releases layers on the engine's existing audio graph. */
export class AmbienceVoices {
  private readonly graph: AmbienceGraph;

  constructor(graph: AmbienceGraph) {
    this.graph = graph;
  }

  startLayer(def: LayerDef, now: number): LayerVoice {
    const ctx = this.graph.context;
    const out = new GainNode(ctx, { gain: 0 });
    const v: LayerVoice = {
      def,
      out,
      panner: null,
      nodes: [out],
      sources: [],
      grains: new Set(),
      current: 0,
      applied: -1,
      nextAt: 0,
      burstLeft: 0,
    };
    let tail: AudioNode = out;
    if (def.positional) {
      v.panner = new StereoPannerNode(ctx);
      v.nodes.push(v.panner);
      out.connect(v.panner);
      tail = v.panner;
    }
    tail.connect(this.graph.ambBus);
    if (def.reverb > 0) {
      const s = new GainNode(ctx, { gain: def.reverb });
      tail.connect(s).connect(this.graph.ambRevIn);
      v.nodes.push(s);
    }
    if (def.delay > 0) {
      const s = new GainNode(ctx, { gain: def.delay });
      tail.connect(s).connect(this.graph.ambDelIn);
      v.nodes.push(s);
    }
    const r = def.recipe;
    switch (r.kind) {
      case 'noiseBed': {
        const src = new AudioBufferSourceNode(ctx, {
          buffer: this.graph.noise.get(r.color) ?? null,
          loop: true,
          playbackRate: 0.97 + this.graph.rnd() * 0.06,
        });
        const chain = this.filterChain(v, r.filters);
        const amp = this.ampStage(v, r.amp);
        src.connect(chain.head);
        chain.tail.connect(amp).connect(out);
        if (r.sweep && r.filters[0]) this.lfo(v, r.sweep, r.sweep.depth, chain.first?.frequency);
        src.start(now, this.graph.rnd() * 2.5);
        v.sources.push(src);
        v.nodes.push(src);
        break;
      }
      case 'drone': {
        const mix = new GainNode(ctx, { gain: 1 / Math.max(1, r.freqs.length) });
        v.nodes.push(mix);
        const oscs: OscillatorNode[] = [];
        r.freqs.forEach((f, i) => {
          for (const sign of [-1, 1]) {
            const osc = new OscillatorNode(ctx, {
              type: r.wave,
              frequency: f,
              detune: (sign * r.detune) / 2,
            });
            const g = new GainNode(ctx, { gain: 0.5 / (1 + i * 0.6) });
            osc.connect(g).connect(mix);
            v.nodes.push(osc, g);
            v.sources.push(osc);
            oscs.push(osc);
          }
        });
        const chain = this.filterChain(v, r.filters);
        const amp = this.ampStage(v, r.amp);
        mix.connect(chain.head);
        chain.tail.connect(amp).connect(out);
        if (r.vibrato) for (const o of oscs) this.lfo(v, r.vibrato, r.vibrato.depth, o.detune);
        for (const o of oscs) o.start(now);
        break;
      }
      case 'fm': {
        const carrier = new OscillatorNode(ctx, { frequency: r.carrier });
        const mod = new OscillatorNode(ctx, { frequency: r.carrier * r.ratio });
        const dev = r.index * r.carrier * r.ratio;
        const modGain = new GainNode(ctx, { gain: dev });
        mod.connect(modGain).connect(carrier.frequency);
        const chain = this.filterChain(v, r.filters);
        const amp = this.ampStage(v, r.amp);
        carrier.connect(chain.head);
        chain.tail.connect(amp).connect(out);
        if (r.indexLfo) this.lfo(v, r.indexLfo, r.indexLfo.depth * dev, modGain.gain);
        v.nodes.push(carrier, mod, modGain);
        v.sources.push(carrier, mod);
        carrier.start(now);
        mod.start(now);
        break;
      }
      case 'grains': {
        const [lo] = r.interval;
        v.nextAt = now + 0.1 + this.graph.rnd() * Math.min(lo, 8);
        break;
      }
    }
    return v;
  }

  stopLayer(v: LayerVoice): void {
    for (const s of v.sources) stopSafely(s);
    for (const s of v.grains) stopSafely(s);
    v.grains.clear();
    for (const n of v.nodes) n.disconnect();
    v.nodes.length = 0;
    v.sources.length = 0;
  }

  private filterChain(
    v: LayerVoice,
    defs: FilterDef[],
  ): { head: AudioNode; tail: AudioNode; first: BiquadFilterNode | null } {
    if (defs.length === 0) {
      const pass = new GainNode(this.graph.context);
      v.nodes.push(pass);
      return { head: pass, tail: pass, first: null };
    }
    const nodes = defs.map((d) => this.biquad(d));
    v.nodes.push(...nodes);
    for (let i = 0; i < nodes.length - 1; i++)
      (nodes[i] as BiquadFilterNode).connect(nodes[i + 1] as BiquadFilterNode);
    const first = nodes[0] as BiquadFilterNode;
    return { head: first, tail: nodes[nodes.length - 1] as BiquadFilterNode, first };
  }

  private biquad(d: FilterDef): BiquadFilterNode {
    return new BiquadFilterNode(this.graph.context, {
      type: d.type,
      frequency: d.freq,
      Q: d.q ?? Math.SQRT1_2,
      gain: d.gain ?? 0,
    });
  }

  /** Amplitude stage: base gain 1 - depth/2 plus an LFO of +-depth/2. */
  private ampStage(v: LayerVoice, amp: Lfo | undefined): GainNode {
    const g = new GainNode(this.graph.context, { gain: amp ? 1 - amp.depth / 2 : 1 });
    v.nodes.push(g);
    if (amp) this.lfo(v, amp, amp.depth / 2, g.gain);
    return g;
  }

  private lfo(v: LayerVoice, l: Lfo, depth: number, target: AudioParam | undefined): void {
    if (!target) return;
    const ctx = this.graph.context;
    const { osc, out, nodes } = createLfo(ctx, l);
    const g = new GainNode(ctx, { gain: depth });
    out.connect(g).connect(target);
    v.nodes.push(...nodes, g);
    v.sources.push(osc);
    // Slightly different rate per voice so layers never pulse together.
    osc.frequency.value = l.rate * (0.9 + this.graph.rnd() * 0.2);
    osc.start(ctx.currentTime);
  }

  scheduleGrains(v: LayerVoice, r: Extract<Recipe, { kind: 'grains' }>, now: number): void {
    const horizon = now + 0.15;
    if (v.nextAt < now - 0.5) v.nextAt = now + this.graph.rnd() * 0.3;
    let guard = 0;
    while (v.nextAt < horizon && guard++ < 40) {
      if (v.burstLeft <= 0) {
        // A new event: decide how many grains it holds (knocks, rattles, wiper strokes).
        const [bLo, bHi] = r.burst ?? [1, 1];
        v.burstLeft = Math.max(1, Math.floor(range(this.graph.rnd, bLo, bHi + 1)));
      }
      this.playGrain(v, r, Math.max(v.nextAt, now));
      v.burstLeft--;
      v.nextAt +=
        v.burstLeft > 0
          ? range(this.graph.rnd, ...(r.gap ?? [0.1, 0.3]))
          : range(this.graph.rnd, r.interval[0], r.interval[1]);
    }
  }

  private playGrain(v: LayerVoice, r: Extract<Recipe, { kind: 'grains' }>, t: number): void {
    const ctx = this.graph.context;
    const g: GrainDef = r.grain;
    const plink = v.def.tags.includes('plink') || v.def.tags.includes('water') ? this.graph.char.plink : 1;
    const pitch = (g.pitch ? range(this.graph.rnd, g.pitch[0], g.pitch[1]) : 1) * plink;
    const dur = g.dur;
    const end = t + dur;
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];
    const env = new GainNode(ctx, { gain: 0 });
    nodes.push(env);
    let tail: AudioNode = env;
    if (g.filter) {
      const f = this.biquad(g.filter);
      nodes.push(f);
      tail.connect(f);
      tail = f;
    }
    if (r.spread) {
      const p = new StereoPannerNode(ctx, { pan: (this.graph.rnd() * 2 - 1) * r.spread });
      nodes.push(p);
      tail.connect(p);
      tail = p;
    }
    tail.connect(v.out);

    // Envelope.
    const a = Math.max(0.0005, g.attack);
    const rel = Math.max(0.001, g.release);
    if (g.babble) {
      const n = Math.floor(range(this.graph.rnd, g.babble.syllables[0], g.babble.syllables[1] + 1));
      const step = dur / Math.max(1, n);
      env.gain.setValueAtTime(0, t);
      for (let i = 0; i < n; i++) {
        const s = t + i * step;
        const amp = 0.4 + 0.6 * this.graph.rnd();
        env.gain.linearRampToValueAtTime(amp, s + step * 0.3);
        env.gain.linearRampToValueAtTime(amp * 0.15, s + step * 0.95);
      }
      env.gain.linearRampToValueAtTime(0, end);
    } else {
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1, t + a);
      env.gain.setValueAtTime(1, Math.max(t + a, end - rel));
      env.gain.linearRampToValueAtTime(0, end);
    }

    if (g.tone) {
      const tone = g.tone;
      const level = new GainNode(ctx, { gain: tone.level ?? 1 });
      level.connect(env);
      nodes.push(level);
      const parts = tone.detune ? [-tone.detune / 2, tone.detune / 2] : [0];
      for (const cents of parts) {
        const osc = new OscillatorNode(ctx, { type: tone.wave, frequency: tone.freq * pitch, detune: cents });
        const glide = tone.glide;
        if (glide && glide.length > 1) {
          osc.frequency.setValueAtTime(tone.freq * pitch * (glide[0] ?? 1), t);
          for (let i = 1; i < glide.length; i++) {
            osc.frequency.linearRampToValueAtTime(
              tone.freq * pitch * (glide[i] ?? 1),
              t + (dur * i) / (glide.length - 1),
            );
          }
        }
        osc.connect(level);
        nodes.push(osc);
        sources.push(osc);
      }
    }
    if (g.noise) {
      const nz = g.noise;
      const src = new AudioBufferSourceNode(ctx, {
        buffer: this.graph.noise.get(nz.color) ?? null,
        loop: true,
      });
      const level = new GainNode(ctx, { gain: nz.level ?? 1 });
      nodes.push(src, level);
      sources.push(src);
      if (g.babble) {
        const sum = new GainNode(ctx, { gain: 1.5 });
        nodes.push(sum);
        const n = Math.max(1, Math.floor(dur / 0.15));
        for (let fi = 0; fi < 3; fi++) {
          const bpf = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 500, Q: 9 - fi * 2 });
          for (let i = 0; i < n; i++) {
            const set = g.babble.formants[Math.floor(this.graph.rnd() * g.babble.formants.length)];
            bpf.frequency.setValueAtTime((set?.[fi] ?? 1000) * pitch, t + i * 0.15);
          }
          src.connect(bpf).connect(sum);
          nodes.push(bpf);
        }
        const shape = this.biquad(nz.filter);
        nodes.push(shape);
        sum.connect(shape).connect(level).connect(env);
      } else {
        const f = this.biquad({ ...nz.filter, freq: nz.filter.freq * pitch });
        nodes.push(f);
        if (nz.sweep && nz.sweep !== 1) {
          f.frequency.setValueAtTime(nz.filter.freq * pitch, t);
          f.frequency.exponentialRampToValueAtTime(Math.max(20, nz.filter.freq * pitch * nz.sweep), end);
        }
        src.connect(f).connect(level).connect(env);
      }
    }
    if (sources.length === 0) {
      for (const n of nodes) n.disconnect();
      return;
    }
    const last = sources[0] as AudioScheduledSourceNode;
    for (const s of sources) {
      if (s instanceof AudioBufferSourceNode) s.start(t, this.graph.rnd() * 2.5);
      else s.start(t);
      s.stop(end + 0.02);
      v.grains.add(s);
    }
    last.onended = () => {
      for (const s of sources) v.grains.delete(s);
      for (const n of nodes) n.disconnect();
    };
  }
}
