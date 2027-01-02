/** The compliance terminal that stands in Outpost-04: placed with the level, used with E or a click. */
import * as THREE from 'three/webgpu';
import type { AudioEngine } from '../../engine/audio/api';
import type { Bindings } from '../../engine/bindings';
import type { MenuAction } from '../../engine/menuPad';
import type { Sim } from '../../sim/world/sim';
import type { CameraFocusOverride, CameraRig } from '../camera';
import type { Probe } from '../hooks';
import { TerminalInteractionController } from '../worldUi';

export interface WorldTerminal {
  /** The hero uses it: mouse and keyboard belong to the terminal. */
  readonly captured: boolean;
  /** How the camera looks at it while it is used, otherwise null. */
  readonly framing: CameraFocusOverride | null;
  /** Interact next to it. False when there is none in reach. */
  tryActivate(): boolean;
  /** Pointer in normalized device coordinates. Clicking returns true when the terminal was hit. */
  click(ndcX: number, ndcY: number): boolean;
  hover(ndcX: number, ndcY: number): void;
  menuAction?(action: MenuAction): void;
  update(time: number): void;
  /** Takes the terminal of the old level away. */
  remove(): void;
  /** Puts one into the first outpost; no other place has it. */
  place(): void;
  probe(from: { x: number; z: number }): Probe['worldTerminal'];
  dispose(): void;
}

const SOUNDS = { open: 'open', close: 'close', hover: 'tab', click: 'click' } as const;

export function createWorldTerminal(deps: {
  sim: Sim;
  scene: THREE.Scene;
  rig: Pick<CameraRig, 'camera' | 'setFocusOverride'>;
  audio: AudioEngine | null;
  /** Where the hidden text for screen readers goes. */
  mirrorHost: HTMLElement;
  narrativeExperiment: boolean;
  reducedMotion(): boolean;
  overlayOpen(): boolean;
  bindings?(): Bindings;
}): WorldTerminal {
  const { sim, scene, rig, audio } = deps;
  let terminal: TerminalInteractionController | null = null;

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!terminal?.isCaptured()) return;
    if (terminal.handleKeyDown(ev.code)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };
  // In the capture phase, and added before the game's own input: a key the terminal takes goes no further.
  const listeners = new AbortController();
  window.addEventListener('keydown', onKeyDown, { capture: true, signal: listeners.signal });

  const update = (timeSec: number): void =>
    terminal?.update(sim, {
      timeSec,
      reducedMotion: deps.reducedMotion(),
      overlayOpen: deps.overlayOpen(),
    });

  return {
    get captured() {
      return terminal?.isCaptured() ?? false;
    },
    get framing() {
      if (!terminal?.isCaptured()) return null;
      const { x, z, rotationY } = terminal.view.placement;
      return { x, y: 1.65, z, azimuth: rotationY, pitch: THREE.MathUtils.degToRad(20), distance: 2.95 };
    },
    tryActivate: () => terminal?.tryActivate() ?? false,
    click: (x, y) => terminal?.handlePointerClick(x, y, rig.camera) ?? false,
    hover: (x, y) => void terminal?.handlePointerMove(x, y, rig.camera),
    menuAction(action) {
      if (!terminal?.isCaptured()) return;
      const code =
        action === 'up'
          ? 'ArrowUp'
          : action === 'down'
            ? 'ArrowDown'
            : action === 'activate'
              ? 'Enter'
              : action === 'back'
                ? 'Escape'
                : null;
      if (code) terminal.handleKeyDown(code);
    },
    update,
    remove() {
      if (!terminal) return;
      terminal.dispose();
      terminal = null;
      rig.setFocusOverride(null);
    },
    place() {
      const { theme, tilesetId, depth, start } = sim.level;
      if (theme !== 'hub' || !(tilesetId === 'projection_sanctuary' || depth === 0)) return;
      terminal = new TerminalInteractionController(sim, {
        viewOptions: {
          placement: { x: start.x + 4.8, z: start.z - 2.6, rotationY: -Math.PI * 0.25 },
        },
        narrativeExperimentEnabled: deps.narrativeExperiment,
        reducedMotion: deps.reducedMotion(),
        mirrorHost: deps.mirrorHost,
        bindings: deps.bindings,
        onUiSound: (cue) => audio?.ui(SOUNDS[cue]),
      });
      scene.add(terminal.view.group);
      update(0);
    },
    probe(from) {
      if (!terminal) return null;
      const { state, menu } = terminal.getSnapshot();
      return {
        state,
        menu,
        x: terminal.view.placement.x,
        z: terminal.view.placement.z,
        dist: terminal.view.distanceTo(from.x, from.z),
        captured: terminal.isCaptured(),
        drawCallsBudget: terminal.view.getDrawCallBudgetCount(),
      };
    },
    dispose() {
      listeners.abort();
      terminal?.dispose();
      terminal = null;
    },
  };
}
