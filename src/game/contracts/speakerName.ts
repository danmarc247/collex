/**
 * Station tags (`gaffer`, `supervisor`, `proptable`, ...) belong to the operators of Outposts II to V.
 * The Outpost-04 operators have tags of their own (`solis`, `kroll`), so one table fits every hub.
 */
const SPEAKER_DISPLAY_NAMES: Readonly<Record<string, string | null>> = Object.freeze({
  gaffer: 'MARGUERITE OKONKWO-BELL',
  solis: 'DR. MAREN SOLIS',
  maren: 'DR. MAREN SOLIS',
  supervisor: 'PHILIPPA MARROW',
  proptable: 'ODALYS FRAME',
  dubbing: 'TEDDY VASQUEZ-MOLL',
  stash: 'SUNIL ABERNATHY-KOWAL',
  vending: 'SUNIL ABERNATHY-KOWAL',
  gate: 'LUDO FENNIMORE',
  kroll: 'VESPER KROLL',
  merchant: 'PELL HARGREAVE',
  pell: 'PELL HARGREAVE',
  marguerite: 'MARGUERITE OKONKWO-BELL',
  okonkwo: 'MARGUERITE OKONKWO-BELL',
  philippa: 'PHILIPPA MARROW',
  marrow: 'PHILIPPA MARROW',
  odalys: 'ODALYS FRAME',
  frame: 'ODALYS FRAME',
  teddy: 'TEDDY VASQUEZ-MOLL',
  vasquez: 'TEDDY VASQUEZ-MOLL',
  sunil: 'SUNIL ABERNATHY-KOWAL',
  abernathy: 'SUNIL ABERNATHY-KOWAL',
  ludo: 'LUDO FENNIMORE',
  fennimore: 'LUDO FENNIMORE',
  anselm: 'ANSELM TERN',
  interlocutor: 'ANSELM TERN',
  sovereign: 'THE PALE SOVEREIGN',
  sump_sweeper: 'SUMP SWEEPER',
  crate_courier: 'CRATE COURIER',
  offshift_runner: 'OFFSHIFT RUNNER',
  cormac: 'CORMAC IDOWU',
  k04: 'K-04',
  k03: 'K-03',
  'deck-log': 'DECK LOG',
  benedikt: 'BENEDIKT',
  bram: 'BRAM',
  dagny: 'DAGNY',
  hollis: 'HOLLIS',
  ines: 'INES',
  intercom: 'INTERCOM',
  kaz: 'KAZ',
  lucius: 'LUCIUS',
  mirela: 'MIRELA',
  nadia: 'NADIA',
  octavia: 'OCTAVIA',
  petrus: 'PETRUS',
  telescreen: 'TELESCREEN',
  winnie: 'WINNIE',
  ysolde: 'YSOLDE',
  stage: null,
  titlecard: null,
});

/** Whether the story may use this speaker tag. */
export const isKnownSpeaker = (tag: string): boolean => Object.hasOwn(SPEAKER_DISPLAY_NAMES, tag);

/**
 * Maps internal Ink speaker tags (`gaffer`, `solis`, `merchant`, `stage`, etc.) to operator names.
 * Returns `null` for stage/narrator lines so no raw `STAGE:` prefix leaks to the player.
 */
export function formatSpeakerDisplayName(rawSpeaker: string | undefined | null): string | null {
  const normalized = (rawSpeaker ?? '').trim().toLowerCase();
  if (!normalized) return null;
  if (Object.hasOwn(SPEAKER_DISPLAY_NAMES, normalized)) {
    return SPEAKER_DISPLAY_NAMES[normalized] ?? null;
  }
  return normalized.toUpperCase();
}
