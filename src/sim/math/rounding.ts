/** Rounds to a number of decimals; halves go up, also below zero. */

export const round1 = (value: number): number => Math.round(value * 10) / 10;
export const round2 = (value: number): number => Math.round(value * 100) / 100;
export const round3 = (value: number): number => Math.round(value * 1000) / 1000;
export const round4 = (value: number): number => Math.round(value * 1e4) / 1e4;
