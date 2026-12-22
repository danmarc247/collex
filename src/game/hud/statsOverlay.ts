/**
 * Real-Time GPU / CPU / FPS Performance Overlay (`stats-gl@4.2.3`).
 *
 * Mounted cleanly in the bottom-right corner (disabled in `?test=1`), toggleable live via
 * the `Tab` Debug Console or `gameBus.emit('stats:toggle')`.
 */
import type Stats from 'stats-gl';
import type * as THREE from 'three/webgpu';
import { markUsed } from '../../engine/libraryRegistry';

export interface StatsOverlay {
  setVisible(visible: boolean): void;
  toggle(): boolean;
  isVisible(): boolean;
  update(opacity?: number): void;
  /** A short line under the graphs (the adaptive resolution scale). Written only when it changes. */
  setNote(text: string): void;
  dispose(): void;
}

async function loadStats(renderer: THREE.WebGPURenderer): Promise<Stats> {
  const { default: StatsGl } = await import('stats-gl');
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
  try {
    stats.init(renderer as never);
  } catch {
    // WebGL fallback or headless context without timer queries still tracks FPS & CPU.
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
  return stats;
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
  let shown: { stats: Stats; note: HTMLElement } | null = null;

  const applyVisible = (): void => {
    if (!shown) return;
    shown.stats.dom.style.opacity = String(0.88 * alpha);
    shown.stats.dom.style.display = visible && alpha > 0 ? 'flex' : 'none';
  };

  // Not needed to start the game, so it stays out of the boot chunk.
  void loadStats(renderer).then((stats) => {
    if (disposed) return;
    const note = document.createElement('div');
    note.style.cssText = 'font: 10px monospace; color: #18e0d0; padding: 2px 4px; align-self: center;';
    note.textContent = noteText;
    stats.dom.appendChild(note);
    stats.dom.dataset.testid = 'stats-overlay';
    document.body.appendChild(stats.dom);
    shown = { stats, note };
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
      if (alpha !== opacity) {
        alpha = opacity;
        applyVisible();
      }
      if (visible) shown?.stats.update();
    },
    dispose() {
      disposed = true;
      shown?.stats.dom.remove();
    },
  };
}
