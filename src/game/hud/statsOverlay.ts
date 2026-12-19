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
    update() {
      if (visible) stats.update();
    },
    dispose() {
      dom.remove();
    },
  };
}
