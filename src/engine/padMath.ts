/** Small helpers for reading a gamepad. */

export function deadzoneScale(x: number, y: number, dead: number): number {
  const m = Math.hypot(x, y);
  if (m < dead) return 0;
  return Math.min(1, (m - dead) / (1 - dead)) / m;
}

export function anyButtonInMask(buttons: readonly number[], mask: number): boolean {
  for (let i = 0; i < buttons.length; i++) {
    if (mask & (1 << (buttons[i] as number))) return true;
  }
  return false;
}
