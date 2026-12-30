/** Memory on the graphics card, summed by the pass or scene that made it (`renderer.info.resources`, three r188). */
import type * as THREE from 'three/webgpu';
import { type GpuMemoryReport, type GpuMemoryRow, gameBus } from './bus';

type Info = THREE.WebGPURenderer['info'];
type Resource = Info['resources'] extends Set<infer R> ? R : never;

export const OUTSIDE_PASSES = 'outside of passes';

/** Post steps share one quad and the scene is renamed during a pass, so the target names the pass. */
export function creatorName(creator: Resource['creator']): string {
  const call = creator?.at(-1);
  if (!call) return OUTSIDE_PASSES;
  if ('computeNode' in call) {
    const first = Array.isArray(call.computeNode) ? call.computeNode[0] : call.computeNode;
    return `compute ${(first as { name?: string } | undefined)?.name || 'step'}`;
  }
  const scene = call.scene.name || (call.scene as { type?: string }).type || 'scene';
  if (!call.renderTarget) return `${scene} to screen`;
  // A shadow target holds depth only, so it has no colour texture.
  const { textures, depthTexture } = call.renderTarget;
  const target = (textures[0]?.name || depthTexture?.name)?.split(' / ')[0];
  return target && target !== 'output' ? `${target} pass` : `${scene} pass`;
}

export function memoryByCreator(resources: Iterable<Resource>): GpuMemoryRow[] {
  const rows = new Map<string, GpuMemoryRow>();
  for (const r of resources) {
    const creator = creatorName(r.creator);
    const row = rows.get(creator) ?? { creator, count: 0, textureBytes: 0, bufferBytes: 0 };
    row.count++;
    if (r.type === 'textures') row.textureBytes += r.size;
    // The size of a program is the length of its source, not memory.
    else if (r.type !== 'programs') row.bufferBytes += r.size;
    rows.set(creator, row);
  }
  return [...rows.values()].sort((a, b) => b.textureBytes + b.bufferBytes - (a.textureBytes + a.bufferBytes));
}

export function gpuMemoryReport(info: Info): GpuMemoryReport {
  const rows = memoryByCreator(info.resources);
  return { rows, bytes: rows.reduce((sum, r) => sum + r.textureBytes + r.bufferBytes, 0) };
}

/** Answers the Debug view, which never touches the renderer itself. Returns the function that stops it. */
export function bindGpuMemory(renderer: THREE.WebGPURenderer): () => void {
  return gameBus.on('debug:memory-query', () => gameBus.emit('debug:memory', gpuMemoryReport(renderer.info)));
}
