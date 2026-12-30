/**
 * The bar every model file must pass, by class. The command `scripts/asset-lint.mjs`, the tests and the
 * MODELS tab of the debug view all read it from here. Plain data without imports, so Node runs it as is.
 */
export interface ModelFacts {
  readonly tris: number;
  readonly materials: number;
  /** Longest side of the largest texture, in pixels. */
  readonly maxTexture: number;
  readonly bytes: number;
  readonly joints: number;
}

/** Upper limits. At or below the Content table in GAME.md. */
export const BUDGET = {
  grunt: { tris: 6000, materials: 2, maxTexture: 1024, bytes: 1.5e6, joints: 41 },
  heavy: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 2.5e6, joints: 41 },
  boss: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 3e6, joints: 80 },
  npc: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 3e6, joints: 41 },
  /** Rigid shapes, each hung on one bone of a shared skeleton. No file is of this class any more. */
  parts: { tris: 2000, materials: 1, maxTexture: 0, bytes: 0.15e6, joints: 0 },
  /** The same with a surface per piece, on the lean skeleton (scripts/forge-figures.mjs). */
  figure: { tris: 3500, materials: 1, maxTexture: 0, bytes: 0.15e6, joints: 0 },
  hero: { tris: 15000, materials: 2, maxTexture: 1024, bytes: 4e6, joints: 80 },
  character: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 3e6, joints: 80 },
  prop: { tris: 3000, materials: 1, maxTexture: 1024, bytes: 2e6, joints: 0 },
  kit: { tris: 2000, materials: 1, maxTexture: 1024, bytes: 1e6, joints: 0 },
} as const satisfies Record<string, ModelFacts>;
export type AssetClass = keyof typeof BUDGET;

/** The owner accepts the 15 joints of `scripts/rig-actors.mjs` for everything that walks. */
const MIN_JOINTS: Partial<Record<AssetClass, number>> = { grunt: 15, heavy: 15, boss: 15, npc: 15 };

export function budgetFailures(cls: AssetClass, facts: ModelFacts): string[] {
  const budget: ModelFacts = BUDGET[cls];
  const fails = (Object.keys(budget) as (keyof ModelFacts)[])
    .filter((k) => facts[k] > budget[k])
    .map((k) => `${k} ${facts[k]} > ${budget[k]}`);
  const min = MIN_JOINTS[cls] ?? 0;
  if (facts.joints < min) fails.push(`joints ${facts.joints} < ${min}`);
  return fails;
}

const SIDED = {
  'upper arm': /^(upper)?arm$/,
  forearm: /^(lower|fore)arm$/,
  thigh: /^up(per)?leg$/,
  shin: /^(lower)?leg$/,
};
const plain = (name: string) => name.toLowerCase().replaceAll(/[._]/g, '');

/** Bones a walking figure needs, in the names of either skeleton. Empty for classes without a skeleton. */
export function missingBones(cls: AssetClass, names: Iterable<string>): string[] {
  if (!MIN_JOINTS[cls]) return [];
  const have = [...names].map(plain);
  const missing = ['hips', 'spine', 'chest', 'head'].filter((bone) => !have.includes(bone));
  for (const [label, pattern] of Object.entries(SIDED))
    for (const side of ['l', 'r'])
      if (!have.some((n) => n.endsWith(side) && pattern.test(n.slice(0, -1))))
        missing.push(`${label} ${side}`);
  return missing;
}
