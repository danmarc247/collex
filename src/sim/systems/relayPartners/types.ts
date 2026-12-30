/** Plain data of the off-shift partners. A leaf module: the HUD and the view may import it. */

/** The three operators, in the order the gate lists them. */
export const PARTNER_IDS = ['kroll', 'solis', 'pell'] as const;
export type PartnerId = (typeof PARTNER_IDS)[number];

export type PartnerCallKind = 'flank' | 'cast' | 'last';

/** Each operator has exactly one kind of call. */
export const PARTNER_CALL: Readonly<Record<PartnerId, PartnerCallKind>> = {
  kroll: 'flank',
  solis: 'cast',
  pell: 'last',
};

export const isPartnerId = (id: unknown): id is PartnerId => (PARTNER_IDS as readonly unknown[]).includes(id);

/** What an attack does, in the coarse kinds a player reacts to differently. */
export type CastName =
  'sweep' | 'ring' | 'beam' | 'fissure' | 'pull' | 'barrage' | 'slam' | 'lunge' | 'shot' | 'circle';

interface CallBase {
  /** Counts up with every call of this session, so that a reader notices a new one. */
  readonly id: number;
  readonly operator: PartnerId;
  /** The tick at which it began. */
  readonly since: number;
  /** Where the mark lies: the nearest of the group, the caster, or the way on. */
  readonly x: number;
  readonly z: number;
}

export type PartnerCall =
  | (CallBase & { readonly kind: 'flank'; readonly pack: number; readonly count: number })
  | (CallBase & {
      readonly kind: 'cast';
      readonly entity: number;
      readonly cast: CastName;
      /** 0 when the wind-up begins, 1 when it lands. */
      readonly progress: number;
    })
  | (CallBase & { readonly kind: 'last'; readonly count: number });
