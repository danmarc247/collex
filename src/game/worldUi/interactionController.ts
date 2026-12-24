import type * as THREE from 'three/webgpu';
import { actionOfKey, type Bindings } from '../../engine/bindings';
import { observeRun, observeWorld } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import { TerminalPresentationController } from './presentation';
import { buildTerminalReadModel } from './readModel';
import { ComplianceTerminalView, type ComplianceTerminalViewOptions } from './terminalView';
import type { TerminalHitTarget, TerminalPresentation } from './types';

export const TERMINAL_INTERACT_RADIUS = 3.4;
export const TERMINAL_DISCONNECT_RADIUS = 4.2;

export interface TerminalInteractionOptions {
  readonly viewOptions?: ComplianceTerminalViewOptions;
  readonly narrativeExperimentEnabled?: boolean;
  readonly reducedMotion?: boolean;
  /** Optional DOM container for an accessible sr-only live region mirror. */
  readonly mirrorHost?: HTMLElement | null;
  /** The player's key bindings: up, down and interact work here too. */
  readonly bindings?: () => Bindings;
  /** Optional UI audio cue callback. */
  readonly onUiSound?: (cue: 'hover' | 'click' | 'open' | 'close') => void;
}

export interface TerminalUpdateContext {
  readonly timeSec: number;
  readonly reducedMotion: boolean;
  readonly overlayOpen: boolean;
}

function hitTestIndex(u: number, v: number, targets: readonly TerminalHitTarget[]): number | null {
  for (const t of targets) {
    if (u >= t.uMin && u <= t.uMax && v >= t.vMin && v <= t.vMax) {
      return t.index;
    }
  }
  return null;
}

/**
 * Coordinates proximity detection, input ownership capture, keyboard-only navigation,
 * UV raycast pointer interaction, disconnection lifecycle, and an accessible DOM mirror
 * for the Outpost-04 Compliance Terminal.
 */
export class TerminalInteractionController {
  readonly view: ComplianceTerminalView;
  readonly presentation: TerminalPresentationController;

  private readonly onUiSound?: (cue: 'hover' | 'click' | 'open' | 'close') => void;
  private readonly bindings?: () => Bindings;
  private mirrorEl: HTMLElement | null = null;
  private lastMirrorRevision = -1;
  private inProximity = false;
  private suppressedByStation = false;
  private disposed = false;

  constructor(sim: Sim | null | undefined, options?: TerminalInteractionOptions) {
    this.view = new ComplianceTerminalView(options?.viewOptions);
    this.presentation = new TerminalPresentationController(buildTerminalReadModel(sim), {
      narrativeExperimentEnabled: options?.narrativeExperimentEnabled ?? false,
      reducedMotion: options?.reducedMotion ?? false,
    });
    this.onUiSound = options?.onUiSound;
    this.bindings = options?.bindings;

    if (options?.mirrorHost && typeof document !== 'undefined') {
      const el = document.createElement('div');
      el.className = 'collex-world-ui-a11y-mirror';
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', 'Outpost-04 Compliance Terminal');
      el.setAttribute('aria-live', 'polite');
      el.style.position = 'absolute';
      el.style.width = '1px';
      el.style.height = '1px';
      el.style.overflow = 'hidden';
      el.style.clipPath = 'inset(50%)';
      el.style.whiteSpace = 'nowrap';
      options.mirrorHost.appendChild(el);
      this.mirrorEl = el;
    }
  }

  /** True when the terminal owns gameplay input (suppresses combat, movement, skills, inventory). */
  isCaptured(): boolean {
    return !this.disposed && this.presentation.getState() === 'active';
  }

  /** True when K-04 is within proximity range and no higher-priority station prompt is active. */
  canActivate(): boolean {
    return !this.disposed && this.inProximity && !this.suppressedByStation;
  }

  isInProximity(): boolean {
    return this.inProximity;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  getSnapshot(): TerminalPresentation {
    return this.presentation.getSnapshot();
  }

  /** Attempts to activate the terminal via interact action or click. Returns true if activated. */
  tryActivate(): boolean {
    if (this.disposed || !this.canActivate() || this.isCaptured()) return false;
    this.presentation.activate();
    this.onUiSound?.('open');
    this.syncMirror();
    return true;
  }

  /** Forces activation (for scripted tests / accessibility invocation). */
  forceActivate(): void {
    if (this.disposed) return;
    this.presentation.activate();
    this.syncMirror();
  }

  /** Cleanly disconnects the terminal and restores gameplay input ownership. */
  disconnect(): void {
    if (this.disposed) return;
    const wasActive = this.presentation.getState() === 'active';
    this.presentation.disconnect(this.inProximity && !this.suppressedByStation);
    if (wasActive) this.onUiSound?.('close');
    this.syncMirror();
  }

  /** Handles keyboard navigation while active. Returns true when the key was consumed. */
  handleKeyDown(code: string): boolean {
    if (!this.isCaptured()) return false;
    const inRange = this.inProximity && !this.suppressedByStation;

    const bindings = this.bindings?.();
    const action = bindings && actionOfKey(bindings, code);
    // A binding of the player wins over the built-in meaning of the same key.
    const nav = action === 'up' || action === 'down' || action === 'interact' ? action : undefined;

    if (nav ? nav === 'up' : code === 'ArrowUp' || code === 'KeyW') {
      this.presentation.applyAction({ type: 'up' }, inRange);
      this.onUiSound?.('hover');
      this.syncMirror();
      return true;
    }
    if (nav ? nav === 'down' : code === 'ArrowDown' || code === 'KeyS') {
      this.presentation.applyAction({ type: 'down' }, inRange);
      this.onUiSound?.('hover');
      this.syncMirror();
      return true;
    }
    if (nav === 'interact' || code === 'Enter' || code === 'Space' || code === 'KeyE' || code === 'KeyF') {
      const res = this.presentation.applyAction({ type: 'confirm' }, inRange);
      this.onUiSound?.(res === 'disconnected' ? 'close' : 'click');
      this.syncMirror();
      return true;
    }
    if (code === 'Backspace') {
      const res = this.presentation.applyAction({ type: 'back' }, inRange);
      this.onUiSound?.(res === 'disconnected' ? 'close' : 'click');
      this.syncMirror();
      return true;
    }
    if (code === 'Escape') {
      this.presentation.applyAction({ type: 'disconnect' }, inRange);
      this.onUiSound?.('close');
      this.syncMirror();
      return true;
    }
    return false;
  }

  /** Updates pointer hover state via UV raycasting on the terminal screen mesh. */
  handlePointerMove(ndcX: number, ndcY: number, camera: THREE.Camera): boolean {
    if (!this.isCaptured()) return false;
    const hit = this.view.raycastScreenUv(ndcX, ndcY, camera);
    const idx = hit ? hitTestIndex(hit.u, hit.v, this.view.getHitTargets()) : null;
    this.presentation.applyAction({ type: 'hover_index', index: idx }, this.inProximity);
    return idx !== null;
  }

  /** Handles pointer click on the terminal screen mesh (activates if in range, or selects menu item). */
  handlePointerClick(ndcX: number, ndcY: number, camera: THREE.Camera): boolean {
    if (this.disposed) return false;
    const hit = this.view.raycastScreenUv(ndcX, ndcY, camera);
    if (!hit) return false;

    if (!this.isCaptured()) {
      return this.tryActivate();
    }

    const idx = hitTestIndex(hit.u, hit.v, this.view.getHitTargets());
    if (idx === null) return true; // Consume click on terminal surface
    const res = this.presentation.applyAction({ type: 'select_index', index: idx }, this.inProximity);
    this.onUiSound?.(res === 'disconnected' ? 'close' : 'click');
    this.syncMirror();
    return true;
  }

  /** Updates read-model projection, proximity/disconnect guards, and 3D view. */
  update(sim: Sim, ctx: TerminalUpdateContext): void {
    if (this.disposed) return;

    const run = observeRun(sim);
    const playerPos = observeWorld(sim).players[0]?.position;
    const dist = playerPos ? this.view.distanceTo(playerPos.x, playerPos.z) : Number.POSITIVE_INFINITY;

    this.suppressedByStation = Boolean(run?.nearStation);
    this.inProximity = dist <= TERMINAL_INTERACT_RADIUS;

    // Auto-disconnect on player death, mutually exclusive overlay opening, or leaving hysteresis radius
    if (this.isCaptured()) {
      const dead = run?.flow === 'dead';
      const tooFar = dist > TERMINAL_DISCONNECT_RADIUS;
      if (dead || ctx.overlayOpen || tooFar) {
        this.disconnect();
      }
    } else {
      this.presentation.setProximity(this.inProximity && !this.suppressedByStation);
    }

    this.presentation.setReducedMotion(ctx.reducedMotion);
    this.presentation.setReadModel(buildTerminalReadModel(sim));

    const snap = this.presentation.getSnapshot();
    this.view.update(snap, ctx.timeSec);
    this.syncMirror();
  }

  private syncMirror(): void {
    if (!this.mirrorEl) return;
    const snap = this.presentation.getSnapshot();
    if (snap.revision === this.lastMirrorRevision) return;
    this.lastMirrorRevision = snap.revision;

    if (snap.state === 'idle') {
      this.mirrorEl.textContent = '';
      return;
    }
    if (snap.state === 'proximity') {
      this.mirrorEl.textContent = `Outpost-04 Compliance Terminal available. ${snap.interactPrompt}`;
      return;
    }
    const activeItem = snap.menuItems[snap.selectedIndex]?.label ?? '';
    const rm = snap.readModel;
    this.mirrorEl.textContent = [
      `Outpost-04 Compliance Terminal (${snap.menu}).`,
      `Operative ${rm.operativeId}, Clearance Level ${rm.clearanceLevel}, Integrity ${rm.integrity}/${rm.integrityMax}, Compliance ${rm.compliance}%, Entropy ${rm.entropy}%.`,
      `Selected: ${activeItem}.`,
      snap.narrativeFragment ? snap.narrativeFragment : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.presentation.disconnect(false);
    this.view.dispose();
    if (this.mirrorEl) {
      this.mirrorEl.remove();
      this.mirrorEl = null;
    }
  }
}
