/** Which inputs end an entrance: attack, move, dodge, confirm and the skills, on every device. */
import type { ActionName, InputState } from '../../../engine/input';

const KEYS: readonly ActionName[] = [
  ...(['up', 'down', 'left', 'right', 'attack', 'dodge', 'interact'] as const),
  ...(['skill1', 'skill2', 'skill3', 'skill4'] as const),
];
const STICK = 0.3;

/** `input` was drained when the entrance began, so whatever is down here was pressed since then. */
export function wantsToSkip(
  input: Pick<InputState, 'pressed' | 'pad' | 'leftPressed' | 'rightPressed'>,
): boolean {
  const { pad } = input;
  return (
    input.leftPressed ||
    input.rightPressed ||
    KEYS.some((action) => input.pressed(action)) ||
    pad.attack ||
    pad.dodgePressed ||
    pad.interactPressed ||
    pad.skillPressed.some(Boolean) ||
    Math.hypot(pad.moveX, pad.moveY) > STICK
  );
}
