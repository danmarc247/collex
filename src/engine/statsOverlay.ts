/**
 * Live overlay: frame rate and processor time from `stats-gl@4.2.3`, and the time of the graphics
 * card from three's `GPUTimer` (stats-gl reads timestamps in a way three r188 has removed).
 *
 * Mounted cleanly in the bottom-right corner (disabled in `?test=1`), toggleable live via
 * the `Tab` Debug Console or `gameBus.emit('stats:toggle')`.
 */
import type Stats from 'stats-gl';
import type * as THREE from 'three/webgpu';
import { createGpuMeter } from './gpuTime';
import { markUsed } from './libraryRegistry';

export interface StatsOverlay {
  setVisible(visible: boolean): void;
  toggle(): boolean;
  isVisible(): boolean;
  /** Call before the frame draws anything; `update` closes the measurement. */
  begin(): void;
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
    trackGPU: false,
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
      begin() {},
      update() {},
      setNote() {},
      dispose() {},
    };
  }

  let visible = true;
  let alpha = 1;
  let disposed = false;
  let noteText = 'res 100%';
  let shown: { stats: Stats; note: HTMLElement; gpu: HTMLElement; restoreRenderer: () => void } | null = null;
  const meter = createGpuMeter(renderer);
  let framesToText = 0;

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
    const line = (text: string): HTMLElement => {
      const el = document.createElement('div');
      el.style.cssText = 'font: 10px monospace; color: #18e0d0; padding: 2px 4px; align-self: center;';
      el.textContent = text;
      stats.dom.appendChild(el);
      return el;
    };
    const gpu = line(meter.text());
    gpu.dataset.testid = 'stats-gpu';
    const note = line(noteText);
    stats.dom.dataset.testid = 'stats-overlay';
    document.body.appendChild(stats.dom);
    shown = { stats, note, gpu, restoreRenderer };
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
    begin() {
      if (!disposed && shown && visible && alpha > 0) meter.begin();
    },
    update(opacity = 1) {
      meter.end();
      if (disposed) return;
      if (alpha !== opacity) {
        alpha = opacity;
        applyVisible();
      }
      if (!visible || !shown) return;
      shown.stats.update();
      if (framesToText-- > 0) return;
      framesToText = 15;
      shown.gpu.textContent = meter.text();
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
