import type { Transition } from './orbitalTransition';
import type { ZoneTension } from './zoneTension';

export function bindVfxPreview(
  orbitalTransition: Transition | null,
  tension: ZoneTension,
  focus: { x: number; z: number },
) {
  const onVfxPreview = (ev: Event) => {
    const detail = (ev as CustomEvent<{ id?: string; category?: string }>).detail;
    if (detail?.category === 'orbital_glitch' && detail.id) {
      orbitalTransition?.play({ variantId: detail.id, label: `VFX // ${detail.id.toUpperCase()}` });
    } else if (detail?.id === 'zone_tension_climax') {
      tension.triggerClimax(focus.x, focus.z);
    }
  };
  const listeners = new AbortController();
  window.addEventListener('collex:vfx-preview', onVfxPreview, { signal: listeners.signal });
  return () => listeners.abort();
}
