import type { SkillActionFlags } from '../shared/protocol';
import { createViewportCache } from './viewportCache';

/**
 * Devices to raw intents. One action map: the game turns these intents into simulation
 * actions; no other module reads keys. Bindings are data so they can be remapped and saved.
 */
export type ActionName =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'attack'
  | 'dodge'
  | 'interact'
  | 'stim'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'skill4'
  | 'inventory'
  | 'camLeft'
  | 'camRight'
  | 'pause';

export type Bindings = Record<ActionName, string[]>;

export const ACTION_NAMES: readonly ActionName[] = [
  'up',
  'down',
  'left',
  'right',
  'attack',
  'dodge',
  'interact',
  'stim',
  'skill1',
  'skill2',
  'skill3',
  'skill4',
  'inventory',
  'camLeft',
  'camRight',
  'pause',
];

/** Keys are KeyboardEvent.code values; Mouse0..2 are mouse buttons. */
export const DEFAULT_BINDINGS: Bindings = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['Mouse0', 'KeyJ'],
  dodge: ['Space', 'ShiftLeft'],
  interact: ['KeyF', 'KeyE'],
  stim: ['KeyQ'],
  skill1: ['Digit1'],
  skill2: ['Digit2'],
  skill3: ['Digit3'],
  skill4: ['Digit4'],
  inventory: ['KeyI', 'Tab'],
  camLeft: ['KeyZ'],
  camRight: ['KeyX'],
  pause: ['Escape'],
};

/** Merges optional partial keybind overrides over `DEFAULT_BINDINGS`, returning a fresh `Bindings` copy. */
export function mergeBindings(
  overrides?: Partial<Record<ActionName, readonly string[]>> | Record<string, readonly string[]>,
): Bindings {
  const merged = {} as Bindings;
  for (const action of ACTION_NAMES) {
    const custom = overrides?.[action];
    if (Array.isArray(custom) && custom.length > 0) {
      merged[action] = [...custom];
    } else {
      merged[action] = [...DEFAULT_BINDINGS[action]];
    }
  }
  return merged;
}

export type { SkillActionFlags };

export interface InputOptions {
  /** Optional predicate returning true when an overlay or modal captures gameplay input. */
  capture?: () => boolean;
}

export interface InputState {
  /** Held right now. */
  held(action: ActionName): boolean;
  /** Went down since the last endFrame(). */
  pressed(action: ActionName): boolean;
  /** Pointer in normalized device coordinates, -1..1, y up. */
  pointer: { x: number; y: number; inside: boolean };
  /** Right mouse button went down since the last endFrame(): click-to-move or attack. */
  moveClick: boolean;
  /** Left mouse button currently held down (ARPG continuous move / attack). */
  leftHeld: boolean;
  /** Left mouse button went down since the last endFrame(). */
  leftPressed: boolean;
  /** Right mouse button currently held down (stand-and-attack). */
  rightHeld: boolean;
  /** Shift key currently held down (stand-in-place attack modifier). */
  shiftHeld: boolean;
  /** Analog gamepad state (polled once per frame via pollGamepad). */
  pad: {
    active: boolean;
    moveX: number;
    moveY: number;
    aimX: number;
    aimY: number;
    attack: boolean;
    dodgePressed: boolean;
    interactPressed: boolean;
    stimPressed: boolean;
    skillPressed: [boolean, boolean, boolean, boolean];
    inventoryPressed: boolean;
    pausePressed: boolean;
    camTurn: number;
  };
  /** Polls the standard browser Gamepad API once per frame. */
  pollGamepad(): void;
  /** Maps keyboard skill1..4 and gamepad shoulder-face chords into Actions, respecting capture. */
  readSkillActions(actions: SkillActionFlags, captured?: boolean): void;
  /** Wheel steps since the last endFrame() (positive zooms out). */
  wheel: number;
  /** Horizontal drag with the middle button since the last endFrame(), in pixels. */
  orbitDrag: number;
  /** True once any key or button was used (audio may unlock). */
  gesture: boolean;
  /** Replaces active keybindings live without recreating the input controller. */
  setBindings(next: Partial<Bindings> | Bindings): void;
  /** Returns a defensive snapshot of the active keybindings. */
  getBindings(): Bindings;
  endFrame(): void;
  dispose(): void;
}

/**
 * Maps `skill1`..`skill4` keyboard presses (`Digit1`–`Digit4` by default) and gamepad
 * shoulder-face chords (`pad.skillPressed[0..3]`) into `actions.skill1`..`actions.skill4`.
 * When `captured` is true (overlay input blocking), all four skill flags are cleared to `false`.
 */
export function mapSkillActions(
  input: Pick<InputState, 'pressed' | 'pad'>,
  actions: SkillActionFlags,
  captured = false,
): void {
  if (captured) {
    actions.skill1 = false;
    actions.skill2 = false;
    actions.skill3 = false;
    actions.skill4 = false;
    return;
  }
  actions.skill1 = input.pressed('skill1') || input.pad.skillPressed[0];
  actions.skill2 = input.pressed('skill2') || input.pad.skillPressed[1];
  actions.skill3 = input.pressed('skill3') || input.pad.skillPressed[2];
  actions.skill4 = input.pressed('skill4') || input.pad.skillPressed[3];
}

export function createInput(
  target: HTMLElement,
  bindings: Bindings = DEFAULT_BINDINGS,
  options?: InputOptions,
): InputState {
  const down = new Set<string>();
  const fresh = new Set<string>();
  let activeBindings: Bindings = mergeBindings(bindings);
  const byCode = new Map<string, ActionName[]>();
  const rebuildByCode = (): void => {
    byCode.clear();
    for (const [action, codes] of Object.entries(activeBindings) as [ActionName, string[]][]) {
      for (const code of codes) byCode.set(code, [...(byCode.get(code) ?? []), action]);
    }
  };
  rebuildByCode();
  const viewportCache = createViewportCache(target);
  const state: InputState = {
    held: (a) => activeBindings[a]?.some((c) => down.has(c)) ?? false,
    pressed: (a) => activeBindings[a]?.some((c) => fresh.has(c)) ?? false,
    pointer: { x: 0, y: 0, inside: false },
    moveClick: false,
    leftHeld: false,
    leftPressed: false,
    rightHeld: false,
    shiftHeld: false,
    pad: {
      active: false,
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      attack: false,
      dodgePressed: false,
      interactPressed: false,
      stimPressed: false,
      skillPressed: [false, false, false, false],
      inventoryPressed: false,
      pausePressed: false,
      camTurn: 0,
    },
    pollGamepad() {
      const p = state.pad;
      p.dodgePressed = false;
      p.interactPressed = false;
      p.stimPressed = false;
      p.skillPressed[0] = false;
      p.skillPressed[1] = false;
      p.skillPressed[2] = false;
      p.skillPressed[3] = false;
      p.inventoryPressed = false;
      p.pausePressed = false;
      p.moveX = 0;
      p.moveY = 0;
      p.aimX = 0;
      p.aimY = 0;
      p.attack = false;
      p.camTurn = 0;
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
      const gp = pads ? Array.from(pads).find((g) => g?.connected) : null;
      if (!gp) {
        p.active = false;
        prevPad.fill(false);
        return;
      }
      p.active = true;
      const dz = (x: number, y: number, dead: number): [number, number] => {
        const m = Math.hypot(x, y);
        if (m < dead) return [0, 0];
        const s = Math.min(1, (m - dead) / (1 - dead)) / m;
        return [x * s, y * s];
      };
      const [lx, ly] = dz(gp.axes[0] ?? 0, gp.axes[1] ?? 0, 0.18);
      const [rx, ry] = dz(gp.axes[2] ?? 0, gp.axes[3] ?? 0, 0.22);
      p.moveX = lx;
      p.moveY = -ly; // Stick up (-1) = screen forward (+1).
      p.aimX = rx;
      p.aimY = -ry;
      const btn = (i: number) => (gp.buttons[i]?.pressed ?? false) || (gp.buttons[i]?.value ?? 0) > 0.35;
      const edge = (i: number) => {
        const now = btn(i);
        const was = prevPad[i] ?? false;
        prevPad[i] = now;
        return now && !was;
      };
      const e0 = edge(0); // A (South)
      const e1 = edge(1); // B (East)
      const e2 = edge(2); // X (West)
      const e3 = edge(3); // Y (North)
      const e4 = edge(4); // LB
      const e5 = edge(5); // RB
      const chordHeld = btn(4) || btn(6); // LB or LT held
      p.skillPressed[0] = chordHeld && e2; // LB/LT + X -> skill1
      p.skillPressed[1] = chordHeld && e3; // LB/LT + Y -> skill2
      p.skillPressed[2] = chordHeld && e1; // LB/LT + B -> skill3
      p.skillPressed[3] = chordHeld && e0; // LB/LT + A -> skill4
      const anyFaceHeld = btn(0) || btn(1) || btn(2) || btn(3);
      p.attack = (!chordHeld && btn(0)) || btn(7); // A (without chord) or RT
      p.dodgePressed = (!chordHeld && e1) || (e4 && !anyFaceHeld); // B (without chord) or LB
      p.interactPressed = !chordHeld && e2; // X (without chord)
      p.stimPressed = (!chordHeld && e3) || e5; // Y (without chord) or RB
      p.inventoryPressed = edge(8); // Back / Select
      p.pausePressed = edge(9); // Start
      p.camTurn = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0); // D-pad Right / Left
      if (
        Math.abs(lx) > 0.05 ||
        Math.abs(ly) > 0.05 ||
        p.attack ||
        p.dodgePressed ||
        p.skillPressed[0] ||
        p.skillPressed[1] ||
        p.skillPressed[2] ||
        p.skillPressed[3]
      ) {
        state.gesture = true;
      }
    },
    readSkillActions(actions, captured) {
      const blocked = captured ?? options?.capture?.() ?? false;
      mapSkillActions(state, actions, blocked);
    },
    wheel: 0,
    orbitDrag: 0,
    gesture: false,
    setBindings(next) {
      activeBindings = mergeBindings(next);
      rebuildByCode();
    },
    getBindings() {
      return mergeBindings(activeBindings);
    },
    endFrame() {
      fresh.clear();
      state.moveClick = false;
      state.leftPressed = false;
      state.wheel = 0;
      state.orbitDrag = 0;
    },
    dispose() {
      ac.abort();
      viewportCache.dispose();
    },
  };
  const ac = new AbortController();
  const opts = { signal: ac.signal } as const;
  const prevPad: boolean[] = [];
  let orbiting = false;

  const press = (code: string) => {
    if (!down.has(code)) fresh.add(code);
    down.add(code);
    state.gesture = true;
  };
  // Firefox shows its context menu on Shift+right click whatever the page says, and the menu takes
  // the pointerup. The next pointer move tells which buttons are still down.
  const releaseLost = (buttons: number | undefined) => {
    if (buttons === undefined) return;
    if (state.leftHeld && !(buttons & 1)) {
      state.leftHeld = false;
      down.delete('Mouse0');
    }
    if (state.rightHeld && !(buttons & 2)) {
      state.rightHeld = false;
      down.delete('Mouse2');
    }
    if (orbiting && !(buttons & 4)) {
      orbiting = false;
      down.delete('Mouse1');
    }
  };
  const editable = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return (
      !!t &&
      (t.tagName === 'INPUT' ||
        t.tagName === 'SELECT' ||
        t.tagName === 'TEXTAREA' ||
        Boolean(t.isContentEditable))
    );
  };

  window.addEventListener(
    'keydown',
    (e) => {
      if (editable(e)) return;
      // Firefox opens quick find on / and ', which then takes every key until it is closed.
      if ((e.key === '/' || e.key === "'") && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      if (byCode.has(e.code) && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow'))) {
        // Keep the page from scrolling or moving focus while playing.
        if (document.activeElement === document.body || document.activeElement === target) e.preventDefault();
      }
      if (!e.repeat) press(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.shiftHeld = true;
    },
    opts,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      down.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        state.shiftHeld = down.has('ShiftLeft') || down.has('ShiftRight');
      }
    },
    opts,
  );
  window.addEventListener(
    'blur',
    () => {
      down.clear();
      state.leftHeld = false;
      state.rightHeld = false;
      state.shiftHeld = false;
    },
    opts,
  );

  // Spec "Outside the canvas": when the pointer leaves the canvas the aim point stays where it was
  // and the pointer is flagged outside. Moves outside the canvas rectangle keep the last position.
  const setPointer = (e: PointerEvent) => {
    const r = viewportCache.read();
    const u = (e.clientX - r.left) / Math.max(1, r.width);
    const v = (e.clientY - r.top) / Math.max(1, r.height);
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      state.pointer.inside = false;
      return;
    }
    state.pointer.x = u * 2 - 1;
    state.pointer.y = -(v * 2 - 1);
    state.pointer.inside = true;
  };
  target.addEventListener(
    'pointerleave',
    () => {
      state.pointer.inside = false;
    },
    opts,
  );
  target.addEventListener(
    'pointerdown',
    (e) => {
      setPointer(e);
      if (e.button === 0) {
        state.leftHeld = true;
        state.leftPressed = true;
      } else if (e.button === 1) orbiting = true;
      else if (e.button === 2) {
        state.moveClick = true;
        state.rightHeld = true;
      }
      press(`Mouse${e.button}`);
    },
    opts,
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      if (e.button === 0) state.leftHeld = false;
      else if (e.button === 1) orbiting = false;
      else if (e.button === 2) state.rightHeld = false;
      down.delete(`Mouse${e.button}`);
    },
    opts,
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      setPointer(e);
      releaseLost(e.buttons);
      if (orbiting) state.orbitDrag += e.movementX;
    },
    opts,
  );
  target.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
  target.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      state.wheel += Math.sign(e.deltaY);
    },
    { signal: ac.signal, passive: false },
  );
  return state;
}
