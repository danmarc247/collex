/** Who works at each station of Outposts II to V. Outpost-04 uses the station ids themselves. */
const PEOPLE = {
  merchant: 'pell',
  vending: 'sunil',
  proptable: 'odalys',
  dubbing: 'teddy',
  gate: 'ludo',
  supervisor: 'philippa',
} as const;

/** The station each operator role of an outpost runs. */
export const STATION_OF_ROLE = {
  quartermaster: 'merchant',
  optics_tech: 'gaffer',
  telemetry_archivist: 'supervisor',
} as const;

/** The bench changes hands: Marguerite in Outposts II and IV, Solis in III and V. */
const BENCH_BY_DEPTH: Readonly<Record<number, string>> = {
  1: 'marguerite',
  2: 'solis',
  3: 'marguerite',
  4: 'solis',
};

const LAST_DEPTH = 4;

/** NPC id whose `post_story_<id>` scene belongs to `station` at `hubDepth` (0 = Outpost-04). */
export function postStoryNpcId(station: string, hubDepth: number): string {
  const depth = Math.min(LAST_DEPTH, Math.max(0, Math.floor(hubDepth)));
  if (depth === 0) return station;
  const person =
    station === 'gaffer'
      ? BENCH_BY_DEPTH[depth]
      : Object.hasOwn(PEOPLE, station)
        ? PEOPLE[station as keyof typeof PEOPLE]
        : undefined;
  return person ? `hub${depth + 1}_${person}` : station;
}

/** The story is over once any ending is reached: `quiet`, `courtesy`, `audit` or `renewal`. */
export const isStoryOver = (ending: string | undefined): boolean => ending !== undefined && ending !== '';
