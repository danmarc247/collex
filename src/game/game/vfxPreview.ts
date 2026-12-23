/** Plays what the Debug menu's VFX tab asks for, with the effects the game itself uses. */
import type { BossPatternId } from '../../sim/ai/bossChoreography';
import type { SimEvent } from '../../sim/events';
import { createEffectPreview, type EffectPreview, type GlowPreview } from '../view/actors/effectPreview';
import { hitBurst } from '../view/fx/hitBurst';
import type { QuarksFx } from '../view/fx/quarks';
import type { ViewContext } from '../view/types';
import type { Transition } from './orbitalTransition';
import type { ScreenFeedback } from './screenFeedback';
import type { ZoneTension } from './zoneTension';

interface Stage {
  at: { x: number; z: number };
  view: EffectPreview;
  orbitalTransition: Transition | null;
  tension: Pick<ZoneTension, 'triggerClimax'>;
  feedback: Pick<ScreenFeedback, 'handle'>;
  particles: Pick<QuarksFx, 'burst'> | null;
}

/** No entity has this number, so nothing in the world reacts. */
const NOBODY = -1;

const hit = (at: Stage['at'], crit: boolean) =>
  ({
    type: 'hit',
    target: NOBODY,
    ...at,
    amount: crit ? 248 : 96,
    crit,
    player: false,
    killed: false,
  }) as const;

const death = (at: Stage['at'], boss: boolean): SimEvent => ({
  type: 'death',
  entity: NOBODY,
  kind: boss ? 'understudy' : 'enforcer',
  ...at,
  elite: !boss,
});

/** Shown in the world and felt in the camera, as in a fight. */
const act = (s: Stage, event: SimEvent): void => {
  s.view.play(event);
  s.feedback.handle([event]);
};
const glow = (id: GlowPreview) => (s: Stage, on: boolean) => s.view.glow(id, on);
const warning = (pattern: BossPatternId) => (s: Stage, on: boolean) => s.view.warning(pattern, on, s.at);

export const VFX_PLAYERS: Readonly<Record<string, (stage: Stage, on: boolean) => void>> = {
  ailment_burn_glow: glow('burn'),
  ailment_poison_glow: glow('poison'),
  ailment_shock_glow: glow('shock'),
  ailment_low_hp_glow: glow('low_hp'),
  quarks_hit_burst: (s) => hitBurst(s.particles, hit(s.at, false)),
  quarks_crit_burst: (s) => hitBurst(s.particles, hit(s.at, true)),
  hitstop_pulse: (s) => s.feedback.handle([hit(s.at, true)]),
  camera_trauma_kick: (s) => s.feedback.handle([{ type: 'explosion', ...s.at, radius: 3, contained: true }]),
  world_text_damage_crit: (s) => s.view.play(hit(s.at, true)),
  boss_death_climax: (s) => act(s, death(s.at, true)),
  rare_death_burst: (s) => act(s, death(s.at, false)),
  boss_slam_ring: warning('halo_charge'),
  boss_cone_sweep: warning('cleave_sweep'),
  boss_piercing_lance: warning('piercing_lance'),
  boss_ground_fissure: warning('ground_fissure'),
  dodge_afterimage_burst(s) {
    s.view.ghosts();
    act(s, { type: 'dodge', ...s.at, angle: 0 });
  },
  floor_descent_transition: (s) => s.orbitalTransition?.play({ label: 'VFX // FLOOR DESCENT' }),
  zone_tension_climax: (s) => s.tension.triggerClimax(s.at.x, s.at.z),
};

export function bindVfxPreview(
  ctx: Pick<ViewContext, 'effectPreview'>,
  orbitalTransition: Transition | null,
  tension: Stage['tension'],
  focus: Stage['at'],
  feedback: Stage['feedback'],
  particles: Stage['particles'],
) {
  const view = createEffectPreview();
  ctx.effectPreview = view;
  const onVfxPreview = (ev: Event) => {
    const detail = (ev as CustomEvent<{ id?: string; category?: string; active?: boolean }>).detail;
    if (!detail?.id) return;
    if (detail.category === 'orbital_glitch') {
      orbitalTransition?.play({ variantId: detail.id, label: `VFX // ${detail.id.toUpperCase()}` });
      return;
    }
    const stage: Stage = {
      at: { x: focus.x, z: focus.z },
      view,
      orbitalTransition,
      tension,
      feedback,
      particles,
    };
    VFX_PLAYERS[detail.id]?.(stage, detail.active !== false);
  };
  const listeners = new AbortController();
  window.addEventListener('collex:vfx-preview', onVfxPreview, { signal: listeners.signal });
  return () => listeners.abort();
}
