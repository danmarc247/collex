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
  | 'inventory'
  | 'camLeft'
  | 'camRight'
  | 'pause';

export type Bindings = Record<ActionName, string[]>;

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
  inventory: ['KeyI', 'Tab'],
  camLeft: ['KeyZ'],
  camRight: ['KeyC'],
  pause: ['Escape'],
};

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
    inventoryPressed: boolean;
    pausePressed: boolean;
    camTurn: number;
  };
  /** Polls the standard browser Gamepad API once per frame. */
  pollGamepad(): void;
  /** Wheel steps since the last endFrame() (positive zooms out). */
  wheel: number;
  /** Horizontal drag with the middle button since the last endFrame(), in pixels. */
  orbitDrag: number;
  /** True once any key or button was used (audio may unlock). */
  gesture: boolean;
  endFrame(): void;
  dispose(): void;
}

export function createInput(target: HTMLElement, bindings: Bindings = DEFAULT_BINDINGS): InputState {
  const down = new Set<string>();
  const fresh = new Set<string>();
  const byCode = new Map<string, ActionName[]>();
  for (const [action, codes] of Object.entries(bindings) as [ActionName, string[]][]) {
    for (const code of codes) byCode.set(code, [...(byCode.get(code) ?? []), action]);
  }
  const state: InputState = {
    held: (a) => bindings[a].some((c) => down.has(c)),
    pressed: (a) => bindings[a].some((c) => fresh.has(c)),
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
      inventoryPressed: false,
      pausePressed: false,
      camTurn: 0,
    },
    pollGamepad() {
      const p = state.pad;
      p.dodgePressed = false;
      p.interactPressed = false;
      p.stimPressed = false;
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
      p.attack = btn(0) || btn(7); // A or RT
      p.dodgePressed = edge(1) || edge(4); // B or LB
      p.interactPressed = edge(2); // X
      p.stimPressed = edge(3) || edge(5); // Y or RB
      p.inventoryPressed = edge(8); // Back / Select
      p.pausePressed = edge(9); // Start
      p.camTurn = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0); // D-pad Right / Left
      if (Math.abs(lx) > 0.05 || Math.abs(ly) > 0.05 || p.attack || p.dodgePressed) state.gesture = true;
    },
    wheel: 0,
    orbitDrag: 0,
    gesture: false,
    endFrame() {
      fresh.clear();
      state.moveClick = false;
      state.leftPressed = false;
      state.wheel = 0;
      state.orbitDrag = 0;
    },
    dispose() {
      ac.abort();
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
  const editable = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
  };

  window.addEventListener(
    'keydown',
    (e) => {
      if (editable(e)) return;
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
    const r = target.getBoundingClientRect();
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
