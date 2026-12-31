export const PLAYER = {
  radius: 0.4,
  baseHp: 100,
  /** Maximum health gained per character level above 1. */
  levelHp: 12,
  baseEnergy: 100,
  /** Top speed in m/s before moveSpeedPct. */
  speed: 7.8,
  /** Steps to reach top speed from rest and to stop from top speed (crisp ARPG responsiveness). */
  accelSteps: 2,
  decelSteps: 2,
  /** Turn rate in rad/s. */
  turnRate: 42,
  /** Move speed factor while an attack winds up or strikes, and while it recovers. */
  attackMoveFactor: 0.3,
  recoverMoveFactor: 0.85,
  /** Click-to-move arrival radius (prevents foot micro-jitter). */
  arriveRadius: 0.45,
  /** Distance between footfall events. */
  stride: 0.95,
  energyRegenPerSecond: 16,
  energyPerKill: 10,
  /** Steps after an attack ends in which holding attack continues the combo chain. */
  comboWindow: 24,
  /** Base crit chance in percent, before critPct. */
  baseCritPct: 12,
  critMult: 1.75,
  /** Player armour: damage * 100 / (100 + armor). */
  armorScale: 100,
  /** Hits taking at least this share of max hp put the player into the 'hit' state. */
  hitStateShare: 0.15,
  hitStateSteps: 10,
  stationRange: 3.5,
} as const;

export const DODGE = {
  steps: 15,
  distance: 7.8,
  iframes: 12,
  cost: 20,
  cooldown: 28,
  /** Evading a strike in this many first steps gives back this share of the maximum energy. */
  preciseSteps: 6,
  preciseRefund: 0.15,
  /** cardboard_decoy relic: decoy lifetime and the range in which it draws aggro. */
  decoySteps: 120,
  decoyAggroRange: 8,
} as const;

export const STIM = {
  healShare: 0.45,
  steps: 60,
  cooldown: 900,
  recoveryPeriod: 300,
  recoveryShare: 0.01,
} as const;

export function stimDose(maxHp: number, bonusPct = 0): number {
  return maxHp * STIM.healShare * (1 + bonusPct / 100);
}
