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
  let disposed = false;
  const onFirst = (ev: Event) => {
    if (disposed || loading || ac.signal.aborted) return;
    loading = true;
    void import('./vfxPreview')
      .then(({ bindVfxPreview }) => {
        if (disposed) return;
        ac.abort();
        offInner = bindVfxPreview(ctx, orbitalTransition, tension, focus, feedback, particles);
        window.dispatchEvent(ev);
      })
      .catch(() => {
        loading = false;
      });
  };
  window.addEventListener('collex:vfx-preview', onFirst, { signal: ac.signal });
  return () => {
    disposed = true;
    ac.abort();
    offInner?.();
    offInner = null;
  };
}
