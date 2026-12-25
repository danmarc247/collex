/**
 * Lazy three.js Inspector (`three/addons/inspector/Inspector.js`, r187) for the debug view.
 *
 * The debug view emits `debug:inspector` on the game bus; this module loads the Inspector with a
 * dynamic import (its own chunk, never in the boot chunk), sets it as `renderer.inspector`, and on
 * detach restores the renderer's previous inspector, which disposes the panel. Disabled in test mode.
 */
import type * as THREE from 'three/webgpu';
import { gameBus, type InspectorState } from './bus';

export function bindInspectorToggle(renderer: THREE.WebGPURenderer, enabled: boolean): () => void {
  let previous: THREE.InspectorBase | null = null;
  let state: InspectorState = enabled
    ? { available: true, attached: false, message: 'Inspector not attached.' }
    : { available: false, attached: false, message: 'Inspector disabled in test mode (?test=1).' };
  let loading = false;
  let disposed = false;
  let wantAttached = false;

  const publish = (next: InspectorState) => {
    state = next;
    gameBus.emit('debug:inspector-state', state);
  };

  const detach = () => {
    if (!state.attached || !previous) return;
    renderer.inspector = previous;
    previous = null;
    publish({ available: true, attached: false, message: 'Inspector detached.' });
  };

  const attach = async () => {
    if (disposed || !enabled || state.attached || loading) return publish(state);
    loading = true;
    try {
      const { Inspector } = await import('three/addons/inspector/Inspector.js');
      if (disposed || !wantAttached) return;
      previous = renderer.inspector;
      renderer.inspector = new Inspector();
      publish({
        available: true,
        attached: true,
        message: `Inspector attached (${(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2'} backend).`,
      });
    } catch (err) {
      if (disposed) return;
      publish({ available: true, attached: false, message: `Inspector failed to load: ${String(err)}` });
    } finally {
      loading = false;
    }
  };

  const offToggle = gameBus.on('debug:inspector', (on) => {
    wantAttached = on;
    if (on) void attach();
    else detach();
  });
  const offQuery = gameBus.on('debug:inspector-query', () => gameBus.emit('debug:inspector-state', state));
  return () => {
    if (disposed) return;
    disposed = true;
    wantAttached = false;
    offToggle();
    offQuery();
    detach();
  };
}
