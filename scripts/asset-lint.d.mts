type AssetClass =
  'grunt' | 'heavy' | 'drone' | 'swarm' | 'boss' | 'npc' | 'hero' | 'character' | 'prop' | 'kit';
type Limits = Record<'tris' | 'materials' | 'maxTexture' | 'bytes' | 'joints', number>;
export const BUDGET: Record<AssetClass, Limits>;
export function budgetFailures(cls: AssetClass, facts: Limits): string[];
