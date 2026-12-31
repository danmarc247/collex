/** The dock and both Outpost displays must agree right down to the last active tick. */
export function stimSeconds(remainingTicks = 0): number {
  return Math.ceil(remainingTicks / 60);
}

export function stimStatus(seconds = 0): string {
  return seconds > 0 ? `${seconds}S` : 'READY';
}
