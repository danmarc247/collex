/**
 * Real-Time GPU / CPU / FPS Performance Overlay (`stats-gl@4.2.3`).
 *
 * Mounted cleanly in the bottom-right corner (disabled in `?test=1`), toggleable live via
 * the `Tab` Debug Console or `gameBus.emit('stats:toggle')`.
 */
import type Stats from 'stats-gl';
import type * as THREE from 'three/webgpu';
import { markUsed } from './libraryRegistry';

export interface StatsOverlay {
  setVisible(visible: boolean): void;
  toggle(): boolean;
  isVisible(): boolean;
  update(opacity?: number): void;
  /** A short line under the graphs (the adaptive resolution scale). Written only when it changes. */
  setNote(text: string): void;
  dispose(): void;
}

interface LoadedStats {
  stats: Stats;
  restoreRenderer(): void;
}

async function loadStats(
  renderer: THREE.WebGPURenderer,
  isDisposed: () => boolean,
): Promise<LoadedStats | null> {
  const { default: StatsGl } = await import('stats-gl');
  if (isDisposed()) return null;
  const stats = new StatsGl({
    trackGPU: true,
    trackHz: false,
    trackCPT: false,
    logsPerSecond: 4,
    graphsPerSecond: 30,
    samplesLog: 40,
    samplesGraph: 10,
    precision: 1,
    horizontal: true,
    minimal: false,
    mode: 0,
  });
  if (isDisposed()) {
    stats.dispose();
    return null;
  }
  const info = (renderer as { info?: { reset?: () => void } }).info;
  const originalReset = info?.reset;
  let patchedReset: (() => void) | undefined;
  try {
    await stats.init(renderer as never);
    if (info && info.reset !== originalReset) patchedReset = info.reset;
  } catch {
    // WebGL fallback or headless context without timer queries still tracks FPS & CPU.
  }
  const restoreRenderer = (): void => {
    if (info && patchedReset && info.reset === patchedReset && originalReset) {
      info.reset = originalReset;
    }
    patchedReset = undefined;
  };
  if (isDisposed()) {
    restoreRenderer();
    stats.dispose();
    return null;
  }
  Object.assign(stats.dom.style, {
    position: 'fixed',
    top: 'auto',
    left: 'auto',
    right: '12px',
    bottom: '12px',
    zIndex: '45',
    opacity: '0.88',
    pointerEvents: 'auto',
  });
  return { stats, restoreRenderer };
}

export function createStatsOverlay(renderer: THREE.WebGPURenderer, enabled: boolean): StatsOverlay {
  markUsed('stats-gl');
  if (!enabled || typeof document === 'undefined') {
    return {
      setVisible() {},
      toggle: () => false,
      isVisible: () => false,
      update() {},
      setNote() {},
      dispose() {},
    };
  }

  let visible = true;
  let alpha = 1;
  let disposed = false;
  let noteText = 'res 100%';
  let shown: { stats: Stats; note: HTMLElement; restoreRenderer: () => void } | null = null;

  const applyVisible = (): void => {
    if (!shown) return;
    shown.stats.dom.style.opacity = String(0.88 * alpha);
    shown.stats.dom.style.display = visible && alpha > 0 ? 'flex' : 'none';
  };

  // Not needed to start the game, so it stays out of the boot chunk.
  void loadStats(renderer, () => disposed).then((loaded) => {
    if (!loaded) return;
    if (disposed) {
      loaded.restoreRenderer();
      loaded.stats.dispose();
      return;
    }
    const { stats, restoreRenderer } = loaded;
    const note = document.createElement('div');
    note.style.cssText = 'font: 10px monospace; color: #18e0d0; padding: 2px 4px; align-self: center;';
    note.textContent = noteText;
    stats.dom.appendChild(note);
    stats.dom.dataset.testid = 'stats-overlay';
    document.body.appendChild(stats.dom);
    shown = { stats, note, restoreRenderer };
    applyVisible();
  });

  return {
    setVisible(v) {
      visible = v;
      applyVisible();
    },
    toggle() {
      visible = !visible;
      applyVisible();
      return visible;
    },
    isVisible: () => visible,
    setNote(text) {
      noteText = text;
      if (shown) shown.note.textContent = text;
    },
    update(opacity = 1) {
      if (disposed) return;
      if (alpha !== opacity) {
        alpha = opacity;
        applyVisible();
      }
      if (visible) shown?.stats.update();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (!shown) return;
      const current = shown;
      shown = null;
      current.restoreRenderer();
      current.stats.dispose();
      current.stats.dom.remove();
    },
  };
}
