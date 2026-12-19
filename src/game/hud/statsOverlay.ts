/**
 * Real-Time GPU / CPU / FPS Performance Overlay (`stats-gl@4.2.3`).
 *
 * Mounted cleanly in the bottom-right corner (disabled in `?test=1`), toggleable live via
 * the `Tab` Debug Console or `gameBus.emit('stats:toggle')`.
 */
import Stats from 'stats-gl';
import type * as THREE from 'three/webgpu';
import { markUsed } from '../../engine/libraryRegistry';

export interface StatsOverlay {
  setVisible(visible: boolean): void;
  toggle(): boolean;
  isVisible(): boolean;
  update(): void;
  /** A short line under the graphs (the adaptive resolution scale). Written only when it changes. */
  setNote(text: string): void;
  dispose(): void;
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

  const stats = new Stats({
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

  const dom = stats.dom;
  dom.style.position = 'fixed';
  dom.style.top = 'auto';
  dom.style.left = 'auto';
  dom.style.right = '12px';
  dom.style.bottom = '12px';
  dom.style.zIndex = '45';
  dom.style.opacity = '0.88';
  dom.style.pointerEvents = 'auto';
  const note = document.createElement('div');
  note.style.cssText = 'font: 10px monospace; color: #18e0d0; padding: 2px 4px; align-self: center;';
  note.textContent = 'res 100%';
  dom.appendChild(note);
  document.body.appendChild(dom);

  let visible = true;

  return {
    setVisible(v) {
      visible = v;
      dom.style.display = v ? 'flex' : 'none';
    },
    toggle() {
      visible = !visible;
      dom.style.display = visible ? 'flex' : 'none';
      return visible;
    },
    isVisible: () => visible,
    setNote(text) {
      note.textContent = text;
    },
    update() {
      if (visible) stats.update();
    },
    dispose() {
      dom.remove();
    },
  };
}
