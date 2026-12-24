/** Effects the Debug menu plays on the hero. Only the picture changes; the simulation never hears of them. */
import type { BossPatternId } from '../../../sim/ai/bossChoreography';
import type { SimEvent } from '../../../sim/events';
import { AILMENT_DEFS } from '../../../sim/systems/ailments';
import type { ActorLookup, Fx } from '../fx';
import type { PlayerGlowInput } from './playerGlow';

export type GlowPreview = 'burn' | 'poison' | 'shock' | 'low_hp';

const WARNING_STEPS = 90;
const DODGE_STEPS = 24;
const LOW_HP = 0.1;

export interface EffectPreview {
  play(event: SimEvent): void;
  glow(id: GlowPreview, on: boolean): void;
  /** Warnings that are on take turns, each growing around the place where it was switched on. */
  warning(pattern: BossPatternId, on: boolean, at?: { x: number; z: number }): void;
  ghosts(): void;
  /** For the view, once per frame, before the live boss draws its own warnings. */
  draw(fx: Pick<Fx, 'onEvents' | 'triggerBossTelegraph' | 'syncBossTelegraph'>, frame: PreviewFrame): void;
  tint(input: PlayerGlowInput): void;
  /** Step of the previewed roll, or null. */
  dodgeStep(tick: number): number | null;
}

interface PreviewFrame {
  tick: number;
  time: number;
  lookup: ActorLookup;
}

export function createEffectPreview(): EffectPreview {
  let events: SimEvent[] = [];
  const glows = new Set<GlowPreview>();
  const warnings = new Map<BossPatternId, { x: number; z: number }>();
  let warned = false;
  let ghostsAsked = false;
  let ghostsFrom = Number.NEGATIVE_INFINITY;
  return {
    play: (event) => void events.push(event),
    glow(id, on) {
      if (on) glows.add(id);
      else glows.delete(id);
    },
    warning(pattern, on, at = { x: 0, z: 0 }) {
      if (on) warnings.set(pattern, { x: at.x, z: at.z });
      else warnings.delete(pattern);
    },
    ghosts() {
      ghostsAsked = true;
    },
    draw(fx, { tick, time, lookup }) {
      if (events.length) {
        const now = events;
        events = [];
        fx.onEvents(now, time, lookup);
      }
      if (warnings.size) {
        const turn = Math.floor(tick / WARNING_STEPS) % warnings.size;
        const [pattern, at] = [...warnings][turn] as [BossPatternId, { x: number; z: number }];
        const progress = (tick % WARNING_STEPS) / WARNING_STEPS;
        fx.triggerBossTelegraph(pattern, { originX: at.x, originZ: at.z, progress });
        warned = true;
      } else if (warned) {
        fx.syncBossTelegraph(null);
        warned = false;
      }
    },
    tint(input) {
      if (!glows.size) return;
      for (const id of ['burn', 'poison', 'shock'] as const) {
        const slot = input.ailments?.[id];
        if (!slot || !glows.has(id)) continue;
        slot.active = true;
        slot.stacks = AILMENT_DEFS[id].maxStacks;
      }
      if (glows.has('low_hp')) input.hpRatio = Math.min(input.hpRatio, LOW_HP);
    },
    dodgeStep(tick) {
      if (ghostsAsked) {
        ghostsAsked = false;
        ghostsFrom = tick;
      }
      const at = tick - ghostsFrom;
      return at < DODGE_STEPS ? at : null;
    },
  };
}
