import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import type * as THREE from 'three/webgpu';

let ktx2Loader: KTX2Loader | null = null;
let ktx2HardwareCompressed = false;

function hasHardwareBlockCompression(loader: KTX2Loader): boolean {
  const cfg = (loader as unknown as { workerConfig?: Record<string, boolean> }).workerConfig;
  if (!cfg) return false;
  return Boolean(cfg.astcSupported || cfg.bptcSupported || cfg.dxtSupported || cfg.etc2Supported);
}

/**
 * Lazily initializes the KTX2 Basis Universal transcoder for the given renderer.
 * Dynamically imports KTX2Loader so it never increases the boot JS bundle.
 * Degrades safely to `false` in Node or headless environments without full support.
 */
export async function initKtx2Support(renderer: THREE.WebGPURenderer): Promise<boolean> {
  if (!renderer || typeof Worker === 'undefined') return false;

  disposeKtx2Loader();

  let loader: KTX2Loader | null = null;
  try {
    const { KTX2Loader: KTX2LoaderCtor } = await import('three/addons/loaders/KTX2Loader.js');
    loader = new KTX2LoaderCtor();
    const baseUrl = import.meta.env?.BASE_URL ?? '/';
    loader.setTranscoderPath(`${baseUrl}basis/`);
    const cores =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
    loader.setWorkerLimit(Math.min(4, Math.max(2, cores)));
    loader.detectSupport(renderer);
    const isWebGL = Boolean((renderer.backend as { isWebGLBackend?: boolean })?.isWebGLBackend);
    ktx2Loader = loader;
    // Only stream `.ktx2` surface textures on WebGPU with hardware block-compression support;
    // on WebGL 2 / SwiftShader fallback, browser-native `.webp` avoids slow WASM RGBA32 transcoding.
    ktx2HardwareCompressed = !isWebGL && hasHardwareBlockCompression(loader);
    return true;
  } catch {
    try {
      loader?.dispose();
    } catch {
      // Ignore disposal errors during failed initialization.
    }
    ktx2Loader = null;
    ktx2HardwareCompressed = false;
    return false;
  }
}

/** Returns the active KTX2Loader singleton, or null if KTX2 support is unavailable. */
export function getKtx2Loader(): KTX2Loader | null {
  return ktx2Loader;
}

function isTestQuery(): boolean {
  if (typeof location === 'undefined') return false;
  try {
    return new URLSearchParams(location.search).get('test') === '1';
  } catch {
    return false;
  }
}

/**
 * Returns true when KTX2 surface texture streaming is active (WebGPU with hardware block
 * compression, outside `?test=1`). Always disabled under `?test=1` and WebGL 2 fallback so
 * golden screenshots stay bit-identical and software renderers never stall in WASM transcoding.
 */
export function shouldUseKtx2Textures(): boolean {
  return getKtx2Loader() !== null && ktx2HardwareCompressed && !isTestQuery();
}

/** Converts a `.webp` texture path to its `.ktx2` sibling path, or null for non-WebP paths. */
export function toKtx2Path(webpPath: string): string | null {
  if (!/\.webp$/i.test(webpPath)) return null;
  return webpPath.replace(/\.webp$/i, '.ktx2');
}

/** Disposes and clears the KTX2Loader singleton. */
export function disposeKtx2Loader(): void {
  if (!ktx2Loader) return;
  try {
    ktx2Loader.dispose();
  } catch {
    // Ignore disposal errors in partial environments.
  }
  ktx2Loader = null;
  ktx2HardwareCompressed = false;
}
