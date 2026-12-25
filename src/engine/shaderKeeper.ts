/**
 * Keeps compiled shaders across level changes. The renderer deletes a pipeline when the last
 * object that uses it is disposed, and every place disposes its own materials: walking back into
 * a place compiled the same programs again. One extra use per pipeline keeps it in the renderer's
 * cache, where the next object with the same source finds it.
 */
import type * as THREE from 'three/webgpu';

/** Pipelines kept at most. All places together need more; the ones unused longest go first. */
export const KEPT_PIPELINES = 512;

interface Counted {
  usedTimes: number;
}
interface Pipeline extends Counted {
  cacheKey?: string;
  vertexProgram?: Counted;
  fragmentProgram?: Counted;
}
interface PipelineCache {
  caches: Map<string, Pipeline>;
  _releasePipeline(pipeline: Pipeline): void;
  _releaseProgram(program: Counted): void;
}

export interface ShaderKeeper {
  /** Call after a place was compiled: keeps everything the renderer holds now. */
  keep(): void;
  /** Releases all held pipeline references back to the renderer cache. Idempotent. */
  dispose(): void;
  /** Pipelines held at the moment. */
  readonly size: number;
}

/** Private fields of three r188 (renderers/common/Pipelines.js); a renderer without them keeps nothing. */
function cacheOf(renderer: THREE.WebGPURenderer): PipelineCache | null {
  const p = (renderer as unknown as { _pipelines?: Partial<PipelineCache> | null })._pipelines;
  return p?.caches instanceof Map && p._releasePipeline && p._releaseProgram ? (p as PipelineCache) : null;
}

export function createShaderKeeper(renderer: THREE.WebGPURenderer, limit = KEPT_PIPELINES): ShaderKeeper {
  // In order of last use: a pipeline in use moves to the end at every `keep`.
  const held = new Set<Pipeline>();

  const release = (cache: PipelineCache, pipeline: Pipeline): void => {
    held.delete(pipeline);
    if (--pipeline.usedTimes === 0) cache._releasePipeline(pipeline);
    for (const program of [pipeline.vertexProgram, pipeline.fragmentProgram]) {
      if (program && --program.usedTimes === 0) cache._releaseProgram(program);
    }
  };

  return {
    get size() {
      return held.size;
    },
    keep() {
      const cache = cacheOf(renderer);
      if (!cache) return;
      for (const pipeline of cache.caches.values()) {
        // Compute pipelines belong to one node each and are never found again.
        if (!pipeline.vertexProgram || !pipeline.fragmentProgram) continue;
        if (!held.has(pipeline)) {
          pipeline.usedTimes++;
          pipeline.vertexProgram.usedTimes++;
          pipeline.fragmentProgram.usedTimes++;
          held.add(pipeline);
        } else if (pipeline.usedTimes > 1) {
          held.delete(pipeline);
          held.add(pipeline);
        }
      }
      for (const pipeline of held) {
        if (held.size <= limit) break;
        if (pipeline.usedTimes === 1) release(cache, pipeline);
      }
    },
    dispose() {
      const cache = cacheOf(renderer);
      if (cache) {
        for (const pipeline of [...held]) {
          // Skip entries already cleared if renderer.dispose() ran before us.
          if (pipeline.cacheKey === undefined || cache.caches.get(pipeline.cacheKey) === pipeline) {
            release(cache, pipeline);
          }
        }
      }
      held.clear();
    },
  };
}
