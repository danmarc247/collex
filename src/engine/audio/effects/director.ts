/** Reads the game once per mix step and moves the shared effects: reverb, delay, filter, phaser and echo. */
import type { SimEvent } from '../../../shared/protocol';
import type { AudioMix, ListenerState } from '../api';
import type { AudioGraph } from '../audioGraph';
import { AUDIO_TUNING as T, type ZoneCharacter } from '../layers';
import {
  type BossWatch,
  EFFECTS,
  type EffectInput,
  type EffectLevel,
  type EffectTargets,
  effectTargets,
  sweepAt,
  watchBoss,
} from './state';

const NO_BOSS: BossWatch = { distance: Number.POSITIVE_INFINITY, deathTick: Number.NEGATIVE_INFINITY };

export class EffectDirector {
  private readonly input: EffectInput;
  private readonly targets = {} as EffectTargets;
  private readonly last = new Map<AudioParam, number>();
  private sweepFrom = Number.NEGATIVE_INFINITY;
  private sweepLength = 0;
  private releaseFrom = Number.NEGATIVE_INFINITY;
  private boss = NO_BOSS;
  private eliteDied = false;

  constructor(
    private readonly graph: AudioGraph,
    character: ZoneCharacter,
  ) {
    this.input = {
      character,
      place: undefined,
      openness: undefined,
      health: 1,
      menu: false,
      halt: false,
      friction: 0,
      calm: false,
      sweep: 0,
      glide: 0,
      release: 0,
    };
  }

  use(level: EffectLevel, now: number): void {
    this.graph.effects.use(level, now);
  }

  setPlace(place: string | undefined): void {
    this.input.place = place;
    this.boss = NO_BOSS;
    this.eliteDied = false;
    this.sweepFrom = this.releaseFrom = Number.NEGATIVE_INFINITY;
  }

  /** The notches run through the mix once. */
  sweep(seconds: number, now: number): void {
    this.sweepFrom = now;
    this.sweepLength = seconds;
  }

  hear(e: SimEvent): void {
    if (e.type === 'death' && e.elite) this.eliteDied = true;
  }

  step(listener: ListenerState, mix: AudioMix, now: number, force: boolean): void {
    const s = this.input;
    this.boss = watchBoss(
      this.boss,
      mix.bossDistance ?? Number.POSITIVE_INFINITY,
      this.eliteDied,
      listener.tick,
    );
    this.eliteDied = false;
    if (this.boss.cue) this.sweep(EFFECTS.bossSweep, now);
    if (this.boss.cue === 'fall') this.releaseFrom = now;
    const { depth, glide } = sweepAt(now - this.sweepFrom, this.sweepLength);
    s.sweep = depth;
    s.glide = glide;
    s.release = Math.max(0, 1 - Math.max(0, now - this.releaseFrom) / EFFECTS.release);
    s.openness = mix.openness;
    s.health = mix.health ?? 1;
    s.menu = mix.menu;
    s.halt = Boolean(mix.entrance);
    s.friction = mix.friction;
    s.calm = Boolean(listener.reduceFlashing || listener.reducedMotion);
    const t = effectTargets(s, this.targets);
    const g = this.graph;
    // The lowest tier keeps the plain room.
    const off = g.effects.level === 'off';
    const c = s.character;
    this.move(g.hallWet.gain, off ? c.hall : t.hall, now, 0.1, force);
    this.move(g.roomWet.gain, off ? c.room : t.room, now, 0.1, force);
    this.move(g.hallPre.delayTime, off ? c.preDelay : t.preDelay, now, 0.2, force);
    this.move(g.hallMetal.gain, t.metal, now, 0.2, force);
    this.move(g.delayOut.gain, t.delay * 0.6, now, 0.1, force);
    if (!off) this.move(g.revDark.frequency, t.damp, now, 0.4, force);
    const feedback = T.delay.feedback + 0.12 * t.delay;
    for (const fb of g.delayFb) this.move(fb.gain, feedback, now, 0.2, force);
    g.effects.apply(t, now, force);
  }

  private move(param: AudioParam, want: number, now: number, tau: number, force: boolean): void {
    if (!force && Math.abs(want - (this.last.get(param) ?? Number.NaN)) <= 1e-4) return;
    this.last.set(param, want);
    param.setTargetAtTime(want, now, tau);
  }
}
