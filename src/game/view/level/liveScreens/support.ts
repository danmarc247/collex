/** Whether this browser can draw a part of the page into a texture, for the back end in use. */
import type * as THREE from 'three/webgpu';

/** What the check reads of a renderer. */
export type Renderer = Pick<THREE.WebGPURenderer, 'domElement' | 'backend'>;

interface Backends {
  readonly isWebGPUBackend?: boolean;
  readonly isWebGLBackend?: boolean;
  readonly device?: { readonly queue?: { drawElementImageToTexture?: unknown } } | null;
  readonly gl?: { texElementSubImage2D?: unknown } | null;
}

const isMethod = (value: unknown): boolean => typeof value === 'function';

export function canDrawPage({ domElement, backend }: Renderer): boolean {
  const canvas = domElement as { requestPaint?: unknown; getElementImageDefaultSize?: unknown };
  if (!isMethod(canvas.requestPaint)) return false;
  const { isWebGPUBackend, isWebGLBackend, device, gl } = backend as unknown as Backends;
  if (isWebGPUBackend) return isMethod(device?.queue?.drawElementImageToTexture);
  return (
    Boolean(isWebGLBackend) &&
    isMethod(gl?.texElementSubImage2D) &&
    isMethod(canvas.getElementImageDefaultSize)
  );
}
