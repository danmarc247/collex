import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import type * as THREE from 'three/webgpu';

let ktx2Loader: KTX2Loader | null = null;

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
    loader.detectSupport(renderer);
    ktx2Loader = loader;
    return true;
  } catch {
    try {
      loader?.dispose();
    } catch {
      // Ignore disposal errors during failed initialization.
    }
    ktx2Loader = null;
    return false;
  }
}

/** Returns the active KTX2Loader singleton, or null if KTX2 support is unavailable. */
export function getKtx2Loader(): KTX2Loader | null {
  return ktx2Loader;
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
}
