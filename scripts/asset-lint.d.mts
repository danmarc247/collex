import type { Document, NodeIO } from '@gltf-transform/core';
import type { AssetClass, ModelFacts } from '../src/game/view/actors/modelBar';

export { BUDGET, budgetFailures, missingBones } from '../src/game/view/actors/modelBar';
export function modelReader(): Promise<NodeIO>;
export function lintModel(
  io: NodeIO,
  file: string,
  cls: AssetClass,
): Promise<{
  doc: Document;
  facts: ModelFacts & { readonly clips: number; readonly gpuTextureBytes: number };
  fails: string[];
}>;
