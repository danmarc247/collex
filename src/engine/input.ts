import type { SkillActionFlags } from '../shared/protocol';
import {
  type ActionName,
  type Bindings,
  DEFAULT_BINDINGS,
  DEFAULT_PAD_BINDINGS,
  mergeBindings,
  type PadBindings,
  parsePadBindings,
  standKeys,
} from './bindings';
import { captureControl, connectedPad, padMask } from './controlCapture';
import { createMenuPad, type MenuAction, menuPadMask, pollMenuScroll } from './menuPad';
import { anyButtonInMask, deadzoneScale } from './padMath';
import { createViewportCache } from './viewportCache';

export {
  ACTION_NAMES,
  type ActionName,
  actionOfKey,
  type Bindings,
  DEFAULT_BINDINGS,
  DEFAULT_PAD_BINDINGS,
  mergeBindings,
  type PadBindings,
  standKeys,
} from './bindings';
export type { SkillActionFlags };

export interface InputOptions {
  padBindings?: Partial<PadBindings>;
  /** Optional predicate returning true when an overlay or modal captures gameplay input. */
  capture?: () => boolean;
  playing?: () => boolean;
}

export interface InputState {
  capture: typeof captureControl;
  /** Held right now. */
  held(action: ActionName): boolean;
  /** Forgets all that is held, on every device: it counts again once it is released and pressed anew. */
  drain(): void;
  /** Went down since the last endFrame(). */
  pressed(action: ActionName): boolean;
  /** Pointer in normalized device coordinates, -1..1, y up. */
  pointer: { x: number; y: number; inside: boolean };
  /** Left mouse button currently held down (ARPG continuous move / attack). */
  leftHeld: boolean;
  /** Left mouse button went down since the last endFrame(). */
  leftPressed: boolean;
  /** Right mouse button currently held down (stand-and-attack). */
  rightHeld: boolean;
  readonly rightPressed?: boolean;
  /** Stand-in-place modifier held (the standGround binding, or an unassigned Right Shift or R). */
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
    skillsPressed: boolean;
    mapPressed: boolean;
    atlasPressed: boolean;
    pausePressed: boolean;
    zoomCyclePressed?: boolean;
    camTurn: number;
  };
  /** Polls the standard browser Gamepad API once per frame. */
  pollGamepad(): void;
  pollMenu(now: number): MenuAction | null;
  pollMenuScroll?(): { x: number; y: number };
  /** Keyboard zoom intent (`[` / `]`): positive zooms out, negative zooms in. */
  readonly keyZoom?: number;
  /** Maps keyboard skill1..4 and gamepad shoulder-face chords into Actions, respecting capture. */
  readSkillActions(actions: SkillActionFlags, captured?: boolean): void;
  /** Wheel steps since the last endFrame() (positive zooms out). */
  wheel: number;
  /** Horizontal drag with the middle button since the last endFrame(), in pixels. */
  orbitDrag: number;
  /** True once any key or button was used (audio may unlock). */
  gesture: boolean;
  /** Replaces active keybindings live without recreating the input controller. */
  setBindings(next: Partial<Bindings>, padBindings?: Partial<PadBindings>): void;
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
  const s = input.pad.skillPressed;
  actions.skill1 = !captured && (input.pressed('skill1') || s[0]);
  actions.skill2 = !captured && (input.pressed('skill2') || s[1]);
  actions.skill3 = !captured && (input.pressed('skill3') || s[2]);
  actions.skill4 = !captured && (input.pressed('skill4') || s[3]);
}

/** LB and LT: held, they turn the face buttons into skills. */
const CHORD = (1 << 4) | (1 << 6);
/** A shoulder held longer than this was meant for a chord, not as a press of its own. */
const TAP_MS = 350;
const EMPTY_AXES: readonly number[] = [];

export function createInput(
  target: HTMLElement,
  bindings: Bindings = DEFAULT_BINDINGS,
  options?: InputOptions,
): InputState {
  const down = new Set<string>();
  const fresh = new Set<string>();
  let padBindings = parsePadBindings(options?.padBindings);
  let activeBindings: Bindings = mergeBindings(bindings);
  let stand = standKeys(activeBindings);
  const byCode = new Map<string, ActionName[]>();
  const rebuildByCode = (): void => {
    byCode.clear();
    for (const [action, codes] of Object.entries(activeBindings) as [ActionName, string[]][]) {
      for (const code of codes) byCode.set(code, [...(byCode.get(code) ?? []), action]);
    }
  };
  rebuildByCode();
  const viewportCache = createViewportCache(target);
  let cancelCapture: (() => void) | undefined;
  let suppressedPad = 0;
  let stickHeld = false;
  const menuPad = createMenuPad();
  const state: InputState = {
    capture(pad, done) {
      cancelCapture?.();
      fresh.clear();
      const end = captureControl(pad, (code) => {
        cancel();
        done(code);
      });
      function cancel() {
        if (cancelCapture !== cancel) return;
        suppressedPad |= padMask();
        cancelCapture = undefined;
        end();
      }
      cancelCapture = cancel;
      return cancel;
    },
    held: (a) => activeBindings[a]?.some((c) => down.has(c)) ?? false,
    pressed: (a) => activeBindings[a]?.some((c) => fresh.has(c)) ?? false,
    pointer: { x: 0, y: 0, inside: false },
    // Pointer recovery must never release the keyboard's independent cursor order.
    get leftHeld() {
      return down.has('Mouse0') || (!byCode.has('KeyU') && down.has('KeyU'));
    },
    get leftPressed() {
      return fresh.has('Mouse0') || (!byCode.has('KeyU') && fresh.has('KeyU'));
    },
    get rightPressed() {
      return fresh.has('Mouse2');
    },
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
      skillsPressed: false,
      mapPressed: false,
      atlasPressed: false,
      pausePressed: false,
      zoomCyclePressed: false,
      camTurn: 0,
    },
    get keyZoom() {
      return (down.has('BracketRight') ? 1 : 0) - (down.has('BracketLeft') ? 1 : 0);
    },
    pollMenuScroll() {
      return cancelCapture ? { x: 0, y: 0 } : pollMenuScroll(connectedPad());
    },
    pollMenu(now) {
      const gp = connectedPad();
      const held = gp ? menuPadMask(gp) : 0;
      const edges = held & ~prevPad;
      prevPad = held;
      // A held confirm must not attack when its click closes the menu.
      suppressedPad = held;
      lastHeld = 0;
      if (cancelCapture || !gp) return menuPad(now, 0, 0, EMPTY_AXES);
      // What was already down during play, such as the press that opened this panel, moves no focus.
      carried &= held;
      return menuPad(now, held & ~carried, edges, gp.axes);
    },
    pollGamepad() {
      menuPad(0, 0, 0, EMPTY_AXES);
      const p = state.pad;
      p.dodgePressed = p.interactPressed = p.stimPressed = false;
      p.skillPressed[0] = p.skillPressed[1] = p.skillPressed[2] = p.skillPressed[3] = false;
      p.inventoryPressed = p.skillsPressed = p.mapPressed = p.atlasPressed = false;
      p.pausePressed = p.zoomCyclePressed = false;
      p.moveX = p.moveY = p.aimX = p.aimY = p.camTurn = 0;
      p.attack = false;
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
      let gp: Gamepad | null = null;
      if (pads) {
        for (let i = 0; i < pads.length; i++) {
          const g = pads[i];
          if (g?.connected) {
            gp = g;
            break;
          }
        }
      }
      if (!gp) {
        p.active = false;
        prevPad = lastHeld = carried = suppressedPad = 0;
        return;
      }
      p.active = true;
      const rawLx = gp.axes[0] ?? 0,
        rawLy = gp.axes[1] ?? 0;
      const ls = deadzoneScale(rawLx, rawLy, 0.18);
      const lx = rawLx * ls,
        ly = rawLy * ls;
      const rawRx = gp.axes[2] ?? 0,
        rawRy = gp.axes[3] ?? 0;
      const rs = deadzoneScale(rawRx, rawRy, 0.22);
      const rx = rawRx * rs,
        ry = rawRy * rs;
      if (ls === 0) stickHeld = false;
      p.moveX = stickHeld ? 0 : lx;
      p.moveY = ly === 0 || stickHeld ? 0 : -ly; // Stick up (-1) = screen forward (+1).
      p.aimX = rx;
      p.aimY = ry === 0 ? 0 : -ry;
      const layout = gp.mapping === 'standard' ? padBindings : DEFAULT_PAD_BINDINGS;
      const buttons = gp.buttons;
      let held = 0;
      for (let i = 0; i < 16; i++) {
        const b = buttons[i];
        if (b && (b.pressed || b.value > 0.35)) held |= 1 << i;
      }
      carried = held;
      suppressedPad &= held;
      if (cancelCapture) suppressedPad |= held;
      held &= ~suppressedPad;
      const edges = held & ~prevPad;
      prevPad = held;
      const chordHeld = !!(held & CHORD);
      // LB and LT open the skill chords, so their own press counts when they come up again without a chord.
      if (edges & CHORD) chordSince = performance.now();
      if (chordHeld && held & 15) chordSince = Number.NEGATIVE_INFINITY;
      const tapped = performance.now() - chordSince < TAP_MS ? lastHeld & ~held & CHORD : 0;
      lastHeld = held;
      p.skillPressed[0] = chordHeld && !!(edges & (1 << 2));
      p.skillPressed[1] = chordHeld && !!(edges & (1 << 3));
      p.skillPressed[2] = chordHeld && !!(edges & (1 << 1));
      p.skillPressed[3] = chordHeld && !!(edges & 1);
      // A shoulder + face chord belongs exclusively to the four skill actions.
      const consumed = chordHeld && held & 15 ? 15 | CHORD : 0;
      const pressedMask = (edges & ~CHORD & ~consumed) | tapped;
      const downMask = held & ~consumed;
      p.attack = anyButtonInMask(layout.attack, downMask);
      p.dodgePressed = anyButtonInMask(layout.dodge, pressedMask);
      p.interactPressed = anyButtonInMask(layout.interact, pressedMask);
      p.stimPressed = anyButtonInMask(layout.stim, pressedMask);
      p.inventoryPressed = anyButtonInMask(layout.inventory, pressedMask);
      p.skillsPressed = anyButtonInMask(layout.skills, pressedMask);
      p.mapPressed = anyButtonInMask(layout.map, pressedMask);
      p.atlasPressed = anyButtonInMask(layout.atlas, pressedMask);
      p.pausePressed = !!(pressedMask & (1 << 9));
      p.zoomCyclePressed = !!(pressedMask & (1 << 10));
      p.camTurn =
        Number(anyButtonInMask(layout.camRight, downMask)) -
        Number(anyButtonInMask(layout.camLeft, downMask));
      if (
        Math.hypot(p.moveX, p.moveY) > 0.05 ||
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
    setBindings(next, pad) {
      if (pad) padBindings = parsePadBindings(pad);
      activeBindings = mergeBindings(next);
      stand = standKeys(activeBindings);
      state.shiftHeld = stand.some((code) => down.has(code));
      rebuildByCode();
    },
    getBindings() {
      return mergeBindings(activeBindings);
    },
    drain() {
      down.clear();
      fresh.clear();
      state.rightHeld = state.shiftHeld = false;
      suppressedPad |= padMask();
      stickHeld = true;
    },
    endFrame() {
      fresh.clear();
      state.wheel = 0;
      state.orbitDrag = 0;
    },
    dispose() {
      cancelCapture?.();
      ac.abort();
      viewportCache.dispose();
    },
  };
  const ac = new AbortController();
  const opts = { signal: ac.signal } as const;
  let prevPad = 0;
  let lastHeld = 0;
  let carried = 0;
  let chordSince = Number.NEGATIVE_INFINITY;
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
    if (!(buttons & 1)) {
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

  // A focused HUD button can turn a dodge into a second click. Preserve menu focus.
  const releaseButton = () => {
    const active = document.activeElement;
    if (!options?.playing?.() || active?.tagName !== 'BUTTON') return false;
    (active as HTMLElement).blur();
    return true;
  };

  window.addEventListener(
    'keydown',
    (e) => {
      if (cancelCapture || editable(e)) return;
      if ((e.key === 'Enter' || e.code === 'NumpadEnter') && options?.capture?.()) return;
      // Firefox opens quick find on / and ', which then takes every key until it is closed.
      if ((e.key === '/' || e.key === "'") && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      if (releaseButton() && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault();
      if (e.code === 'Tab' && options?.playing?.()) e.preventDefault();
      if (byCode.has(e.code) && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow'))) {
        // Keep the page from scrolling or moving focus while playing.
        if (document.activeElement === document.body || document.activeElement === target) e.preventDefault();
      }
      if (!e.repeat) press(e.code);
      if (stand.includes(e.code)) state.shiftHeld = true;
    },
    opts,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      down.delete(e.code);
      if (stand.includes(e.code)) {
        state.shiftHeld = stand.some((code) => down.has(code));
      }
    },
    opts,
  );
  window.addEventListener(
    'blur',
    () => {
      down.clear();
      fresh.clear();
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
      if (cancelCapture || e.button >= 3) return;
      setPointer(e);
      if (e.button === 1) orbiting = true;
      else if (e.button === 2) state.rightHeld = true;
      press(`Mouse${e.button}`);
    },
    opts,
  );
  // Side buttons (Mouse3/Mouse4) work even over open panels so rebound buttons can toggle them closed.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (cancelCapture || e.button < 3) return;
      press(`Mouse${e.button}`);
    },
    opts,
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      if (e.button === 1) orbiting = false;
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
