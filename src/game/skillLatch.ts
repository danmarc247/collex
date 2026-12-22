import type { InputState } from '../engine/input';
import type { SkillActionFlags } from '../shared/protocol';

/** Where the player stands and looks, for a cast that has no cursor to aim with. */
interface HeroPose {
  readonly x: number;
  readonly z: number;
  readonly angle: number;
}

const FLAGS = ['skill1', 'skill2', 'skill3', 'skill4'] as const;
const AIM_AHEAD_M = 6;

/**
 * Holds skill presses until a simulation step takes them: a frame may run no step at all (high
 * refresh rate, hit stop), and one press must cast once even when a frame runs several steps.
 */
export interface SkillLatch {
  /** Adds this frame's keyboard and gamepad presses. */
  read(input: Pick<InputState, 'readSkillActions'>): void;
  /** Adds a click on dock slot 0..3. */
  click(slot: number): void;
  readonly pending: boolean;
  /**
   * Moves the held presses into `actions` and forgets them. A dock click aims where the hero looks,
   * because the cursor is on the dock then.
   */
  take(actions: SkillActionFlags & { aimX: number; aimZ: number }, hero: () => HeroPose | null): void;
  clear(): void;
}

export function createSkillLatch(): SkillLatch {
  const held = [false, false, false, false];
  const frame: SkillActionFlags = { skill1: false, skill2: false, skill3: false, skill4: false };
  let clicked = false;
  const clear = (): void => {
    held.fill(false);
    clicked = false;
  };
  return {
    read(input) {
      input.readSkillActions(frame);
      FLAGS.forEach((flag, i) => {
        if (frame[flag]) held[i] = true;
      });
    },
    click(slot) {
      if (slot < 0 || slot >= held.length) return;
      held[slot] = true;
      clicked = true;
    },
    get pending() {
      return held.includes(true);
    },
    take(actions, hero) {
      FLAGS.forEach((flag, i) => {
        actions[flag] = held[i] ?? false;
      });
      const pose = clicked ? hero() : null;
      if (pose) {
        actions.aimX = pose.x + Math.sin(pose.angle) * AIM_AHEAD_M;
        actions.aimZ = pose.z + Math.cos(pose.angle) * AIM_AHEAD_M;
      }
      clear();
    },
    clear,
  };
}
