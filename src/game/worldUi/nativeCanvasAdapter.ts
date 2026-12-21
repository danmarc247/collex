import * as THREE from 'three/webgpu';
import {
  createTerminalScreenMaterial,
  type TerminalScreenMaterial,
} from '../../engine/materials/terminalScreen';
import { renderTerminalCanvas } from './canvasRenderer';
import {
  DEFAULT_TERMINAL_THEME,
  type TerminalHitTarget,
  type TerminalPresentation,
  type TerminalTheme,
  type WorldSpaceUIAdapter,
} from './types';

export interface NativeCanvasAdapterOptions {
  readonly width?: number;
  readonly height?: number;
  readonly theme?: TerminalTheme;
  readonly maxAnisotropy?: number;
  readonly name?: string;
}

/**
 * Strategy B implementation of `WorldSpaceUIAdapter`:
 * Native `three/webgpu` + `three/tsl` `MeshStandardNodeMaterial` + dirty-flagged `CanvasTexture`.
 * Zero external UI dependencies, zero per-frame texture uploads when presentation revision is unchanged.
 */
export class NativeCanvasWorldSpaceUIAdapter implements WorldSpaceUIAdapter {
  readonly texture: THREE.CanvasTexture;
  readonly screenMaterial: TerminalScreenMaterial;

  private readonly canvas: HTMLCanvasElement | null;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly theme: TerminalTheme;
  private width: number;
  private height: number;
  private mounted = false;
  private visible = true;
  private focused = false;
  private disposed = false;
  private lastRenderedRevision = -1;
  private uploadCount = 0;
  private hitTargets: TerminalHitTarget[] = [];

  constructor(options?: NativeCanvasAdapterOptions) {
    this.width = Math.max(256, Math.round(options?.width ?? 1024));
    this.height = Math.max(192, Math.round(options?.height ?? 768));
    this.theme = options?.theme ?? DEFAULT_TERMINAL_THEME;

    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      this.ctx = this.canvas.getContext('2d');
    } else {
      this.canvas = null;
      this.ctx = null;
    }

    this.texture = new THREE.CanvasTexture(
      this.canvas ?? ({ width: this.width, height: this.height } as HTMLCanvasElement),
    );
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = Math.max(1, Math.min(4, options?.maxAnisotropy ?? 4));

    this.screenMaterial = createTerminalScreenMaterial({
      map: this.texture,
      name: options?.name ?? 'outpost_compliance_terminal_screen',
    });
  }

  /** Number of GPU texture uploads performed (for performance & idle-cost tests). */
  getTextureUploadCount(): number {
    return this.uploadCount;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  mount(): void {
    if (this.disposed) return;
    this.mounted = true;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
  }

  setFocused(focused: boolean): void {
    this.focused = focused;
  }

  resize(width: number, height: number): void {
    if (this.disposed) return;
    const nextW = Math.max(256, Math.round(width));
    const nextH = Math.max(192, Math.round(height));
    if (nextW === this.width && nextH === this.height) return;
    this.width = nextW;
    this.height = nextH;
    if (this.canvas) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    // Force redraw on next update
    this.lastRenderedRevision = -1;
  }

  update(presentation: TerminalPresentation, timeSec: number): void {
    if (this.disposed || !this.mounted || !this.visible) return;

    const intensity =
      presentation.state === 'active' ? 1.25 : presentation.state === 'proximity' ? 0.98 : 0.62;
    const entropyNorm = Math.max(0, Math.min(1, presentation.readModel.entropy / 100));

    this.screenMaterial.update({
      time: timeSec,
      intensity,
      focus: this.focused || presentation.state === 'active' ? 1 : 0,
      entropy: presentation.narrativeExperimentEnabled ? entropyNorm : 0,
      reducedMotion: presentation.reducedMotion,
    });

    // Dirty-revision gate: skip Canvas 2D redraw and GPU texture upload when unchanged.
    if (presentation.revision === this.lastRenderedRevision) return;
    this.lastRenderedRevision = presentation.revision;

    if (this.ctx) {
      this.hitTargets = renderTerminalCanvas(this.ctx, presentation, this.theme, this.width, this.height);
    } else {
      // Headless Node fallback: still compute deterministic UV hit targets without a 2D canvas.
      this.hitTargets = computeHeadlessHitTargets(presentation, this.width, this.height);
    }

    this.texture.needsUpdate = true;
    this.uploadCount += 1;
  }

  getHitTargets(): readonly TerminalHitTarget[] {
    return this.hitTargets;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mounted = false;
    this.hitTargets = [];
    this.screenMaterial.dispose();
    this.texture.dispose();
  }
}

function computeHeadlessHitTargets(
  presentation: TerminalPresentation,
  canvasW: number,
  canvasH: number,
): TerminalHitTarget[] {
  if (presentation.state !== 'active') return [];
  const x = 64;
  const rowWidth = canvasW - 128;
  const startY = presentation.menu === 'root' ? 434 : 514;
  const rowH = 52;
  const gap = 8;
  return presentation.menuItems.map((item, i) => {
    const topY = startY + i * (rowH + gap);
    return Object.freeze({
      index: i,
      id: item.id,
      uMin: x / canvasW,
      uMax: (x + rowWidth) / canvasW,
      vMax: 1 - topY / canvasH,
      vMin: 1 - (topY + rowH) / canvasH,
    });
  });
}
