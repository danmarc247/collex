import type { QuarksFx } from '../view/fx/quarks';
import type { ViewContext } from '../view/types';
import type { Transition } from './orbitalTransition';
import type { ScreenFeedback } from './screenFeedback';
import type { ZoneTension } from './zoneTension';

/** Lazy shell for Debug -> VFX preview so `vfxPreview.ts` and `effectPreview.ts` stay out of the boot bundle. */
export function bindLazyVfxPreview(
  ctx: ViewContext,
  orbitalTransition: Transition | null,
  tension: Pick<ZoneTension, 'triggerClimax'>,
  focus: { x: number; z: number },
  feedback: Pick<ScreenFeedback, 'handle'>,
  particles: Pick<QuarksFx, 'burst'> | null,
): () => void {
  const ac = new AbortController();
  let offInner: (() => void) | null = null;
  let loading = false;
  const onFirst = (ev: Event) => {
    if (loading || ac.signal.aborted) return;
    loading = true;
    ac.abort();
    void import('./vfxPreview')
      .then(({ bindVfxPreview }) => {
        offInner = bindVfxPreview(ctx, orbitalTransition, tension, focus, feedback, particles);
        window.dispatchEvent(ev);
      })
      .catch(() => {});
  };
  window.addEventListener('collex:vfx-preview', onFirst, { signal: ac.signal });
  return () => {
    ac.abort();
    offInner?.();
  };
}
