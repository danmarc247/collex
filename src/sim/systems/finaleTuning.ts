/** Every number of the finale in `wet_room_finale` (OpenSpec change act4-finale). No logic here. */

export const FINALE = {
  addressDistance: 10,
  addressLatestStep: 300,
  operatives: 12,
  /** Steps without an attack until Silence starts. */
  silenceAfterSteps: 480,
  /** Steps without an attack until the refusal notice shows. */
  noticeAfterSteps: 180,
  /** Steps of Silence until the last words. Until then an attack ends it. */
  lastWordsStep: 480,
  /** Beat steps from the start of Silence (openspec/specs/finale-stage/spec.md "Silence beats"). */
  silenceBeats: { chimesStutter: 0, radioPing: 240, emitterOff: 360, waterStill: 480 },
  /** How long the core stays open: attack or stand still. */
  coreSteps: 300,
  /** A swing already under way when the core opens is not an answer. */
  coreIgnoreAttackSteps: 60,
  playerHurtBelow: 0.3,
  stillLineSteps: [180, 330] as readonly number[],
  gateLevel: 30,
  gateKnowledge: 90,
} as const;

export const FINALE_GATE_ZONES = ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex'] as const;

export const FINALE_ARENA = {
  zoneId: 'wet_room_finale',
  zoneLevel: 30,
  operativePack: 9001,
  bossPack: 9999,
  /**
   * Health factors on top of the enemy's own health at its level. Goal: the twelve together last 30 to 60 s, the
   * Pale Sovereign 120 to 180 s with 30 s or more for each of its phases (tests/unit/sim/finaleLength.test.ts).
   */
  operativeHpMult: 132,
  operativeRoundScale: 0.7,
  bossHpMult: 88.8,
  /** Damage factor on top of the stock `understudy` base damage for melee and special attacks. */
  bossDamageMult: 1.85,
  /** Metres between the chair and the place where the Pale Sovereign rises. */
  bossDistance: 4,
  /** Longer than any visit: the fallen keep lying in the water. */
  lieFlatSteps: 0x3fffffff,
  /** Friction from which the story lets the player refuse. */
  refusalFriction: 15,
  /** Radius factor of the paint while the operatives fight. */
  ensembleSplatScale: 1.5,
  /** Steps of calm between two special attacks. */
  specialRestSteps: 105,
  /** Outer radius of the shown warning ring before a shockwave leaves the Pale Sovereign. */
  ringWarningRadius: 3.15,
} as const;
