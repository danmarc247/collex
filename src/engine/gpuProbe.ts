import * as THREE from 'three/webgpu';

const MAX_PROBE_FRAMES = 4;
const DEFAULT_DEADLINE_MS = 80;

/**
 * Renders up to 4 tiny frames within a hard wall-clock deadline and returns the mean render time
 * in milliseconds, skipping frame 0 warm-up when at least 2 frames completed.
 */
export function probeGpuFrameMs(
  renderer: Pick<THREE.WebGPURenderer, 'render'>,
  deadlineMs = DEFAULT_DEADLINE_MS,
): number {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 20);
  camera.position.set(0, 0, 2.5);
  const geometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const material = new THREE.MeshStandardNodeMaterial({
    color: 0x88aacc,
    roughness: 0.5,
    metalness: 0.1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  const light = new THREE.DirectionalLight(0xffffff, 1.5);
  light.position.set(2, 3, 2);
  scene.add(mesh, light);

  const frameTimes: number[] = [];
  const t0 = performance.now();
  try {
    for (let i = 0; i < MAX_PROBE_FRAMES; i += 1) {
      if (i > 0 && performance.now() - t0 >= deadlineMs) break;
      mesh.rotation.y = i * 0.4;
      const frameStart = performance.now();
      renderer.render(scene, camera);
      const frameEnd = performance.now();
      frameTimes.push(Math.max(0, frameEnd - frameStart));
      if (frameEnd - t0 >= deadlineMs) break;
    }
  } finally {
    scene.clear();
    geometry.dispose();
    material.dispose();
    light.dispose();
  }

  if (frameTimes.length === 0) return deadlineMs;
  const samples = frameTimes.length >= 2 ? frameTimes.slice(1) : frameTimes;
  const totalMs = samples.reduce((sum, ms) => sum + ms, 0);
  return totalMs / samples.length;
}
