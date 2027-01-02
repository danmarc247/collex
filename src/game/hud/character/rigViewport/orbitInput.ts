/** Turns pointer, keyboard and gamepad input into orbit steps while the preview runs. */

import type { KeyOrbitInputObj, RigOrbitState } from './orbit';

export function createOrbitInput(orbit: RigOrbitState, isRunning: () => boolean) {
  // Held-key bitmask (bits: 0=left, 1=right, 2=up, 3=down)
  let keyMask = 0;
  const keyFlags: KeyOrbitInputObj = { left: false, right: false, up: false, down: false };

  const pollConnectedGamepad = (dt: number): void => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad?.connected) continue;
      const axes = pad.axes;
      if (axes.length >= 4) {
        const rx = axes[2] ?? 0;
        const ry = axes[3] ?? 0;
        orbit.stepGamepadOrbit(rx, ry, dt);
        break;
      }
    }
  };

  /** Held keys and gamepad sticks for one frame. */
  function step(dt: number): void {
    if (keyMask !== 0 && dt > 0) {
      keyFlags.left = (keyMask & 1) !== 0;
      keyFlags.right = (keyMask & 2) !== 0;
      keyFlags.up = (keyMask & 4) !== 0;
      keyFlags.down = (keyMask & 8) !== 0;
      orbit.stepKeyOrbit(keyFlags, dt);
    }

    if (dt > 0) {
      pollConnectedGamepad(dt);
    }
  }

  function bind(el: HTMLElement, signal: AbortSignal): void {
    let activePointerId: number | null = null;
    let lastPointerX = 0;
    let lastPointerY = 0;

    el.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        if (!isRunning()) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        activePointerId = e.pointerId;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          // Ignore synthetic PointerEvent capture errors in tests
        }
      },
      { signal },
    );

    el.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        if (!isRunning() || activePointerId !== e.pointerId) return;
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        orbit.dragDelta(dx, dy);
      },
      { signal },
    );

    const endPointer = (e: PointerEvent): void => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      try {
        el.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore
      }
    };

    el.addEventListener('pointerup', endPointer, { signal });
    el.addEventListener('pointercancel', endPointer, { signal });

    el.addEventListener(
      'keydown',
      (e: KeyboardEvent) => {
        if (!isRunning()) return;
        switch (e.key) {
          case 'ArrowLeft':
          case 'q':
          case 'Q':
            keyMask |= 1;
            orbit.stepKeyOrbit({ left: true }, 1 / 60);
            e.preventDefault();
            e.stopPropagation();
            break;
          case 'ArrowRight':
          case 'e':
          case 'E':
            keyMask |= 2;
            orbit.stepKeyOrbit({ right: true }, 1 / 60);
            e.preventDefault();
            e.stopPropagation();
            break;
          case 'ArrowUp':
            keyMask |= 4;
            orbit.stepKeyOrbit({ up: true }, 1 / 60);
            e.preventDefault();
            e.stopPropagation();
            break;
          case 'ArrowDown':
            keyMask |= 8;
            orbit.stepKeyOrbit({ down: true }, 1 / 60);
            e.preventDefault();
            e.stopPropagation();
            break;
          case 'r':
          case 'R':
          case 'Home':
            orbit.resetOrbit();
            e.preventDefault();
            e.stopPropagation();
            break;
        }
      },
      { signal },
    );

    el.addEventListener(
      'keyup',
      (e: KeyboardEvent) => {
        switch (e.key) {
          case 'ArrowLeft':
          case 'q':
          case 'Q':
            keyMask &= ~1;
            break;
          case 'ArrowRight':
          case 'e':
          case 'E':
            keyMask &= ~2;
            break;
          case 'ArrowUp':
            keyMask &= ~4;
            break;
          case 'ArrowDown':
            keyMask &= ~8;
            break;
        }
      },
      { signal },
    );

    el.addEventListener(
      'blur',
      () => {
        keyMask = 0;
        activePointerId = null;
      },
      { signal },
    );
  }

  return {
    step,
    bind,
    releaseKeys(): void {
      keyMask = 0;
    },
  };
}
