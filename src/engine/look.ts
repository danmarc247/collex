import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { pass } from 'three/tsl';
import * as THREE from 'three/webgpu';

/**
 * The one place that sets tone mapping, exposure, shadow type and the post stack.
 * Values follow GAME.md, Quality bar, Look.
 */
export const LOOK = {
  toneMapping: THREE.NeutralToneMapping,
  exposure: 1.0,
  shadowMapSize: 1024,
  bloom: { strength: 0.35, radius: 0.4, threshold: 0.85 },
} as const;

export function applyLook(renderer: THREE.WebGPURenderer): void {
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

export interface Pipeline {
  render(): void;
  setCamera(camera: THREE.Camera): void;
}

/** Post stack in the fixed order of GAME.md: (ao), bloom, (grading), antialiasing. */
export function createPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): Pipeline {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  pipeline.outputNode = color.add(bloom(color, LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold));
  return {
    render: () => pipeline.render(),
    setCamera: (next) => {
      scenePass.camera = next;
    },
  };
}
