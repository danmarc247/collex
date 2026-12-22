export type MenuAction = 'next' | 'previous' | 'activate' | 'back';

export function createMenuPad() {
  let direction = 0;
  let repeatAt = 0;
  return (now: number, held: number, edges: number, axes: readonly number[]): MenuAction | null => {
    const x = axes[0] ?? 0,
      y = axes[1] ?? 0;
    const stick = Math.abs(y) >= Math.abs(x) ? y : x;
    const forward = Number(Boolean(held & ((1 << 13) | (1 << 15))));
    const backward = Number(Boolean(held & ((1 << 12) | (1 << 14))));
    const move = forward - backward || (Math.abs(stick) > 0.5 ? Math.sign(stick) : 0);
    const changed = move !== direction;
    direction = move;
    if (changed) repeatAt = now + 350;
    if (edges & (1 << 1)) return 'back';
    if (edges & 1) return 'activate';
    if (!move || (!changed && now < repeatAt)) return null;
    if (!changed) repeatAt += 110 * (1 + Math.floor((now - repeatAt) / 110));
    return move > 0 ? 'next' : 'previous';
  };
}
