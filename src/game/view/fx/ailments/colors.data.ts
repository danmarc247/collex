/** Colours of the ailments on enemies. Burn, poison and shock match the glow of the player. */
export const AILMENT_COLOR = {
  burn: 0xff6a1f,
  poison: 0x36d96a,
  shock: 0x7a3cff,
  shockCore: 0x9fe8ff,
  cryo: 0xcfeaff,
  /** The slag cloud, which hurts enemies only: clearly not the red and amber of an attack. */
  slag: 0x8a9440,
} as const;

/** Text colours of the callouts, light enough to read on dark floors. */
export const CALLOUT_COLOR = { burn: '#FF9A5A', poison: '#6BE893', shock: '#B9A0FF' } as const;
