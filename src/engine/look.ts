import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { rgbShift } from 'three/addons/tsl/display/RGBShiftNode.js';
import { float, mix, pass, screenUV, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Quality } from './quality';

/**
 * The one place that sets tone mapping, exposure, shadow type and the post stack.
 * Values follow GAME.md, Quality bar, Look. A change here is a look change: it needs the
 * reference gallery and the owner's sign-off (skill look-and-lighting).
 */
export const LOOK = {
  toneMapping: THREE.NeutralToneMapping,
  exposure: 1.0,
  bloom: { strength: 0.55, radius: 0.55, threshold: 0.8 },
  /** Darkening toward the screen corners, 0..1. */
  vignette: 0.42,
  /** Resting colour-channel split in screen units; effects add to it. */
  rgbShiftBase: 0.0006,
} as const;

export function applyLook(renderer: THREE.WebGPURenderer): void {
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

/** Live controls of the post stack. Written by the game from feedback, never by materials. */
export interface PostControls {
  /** Extra colour-channel split, 0..1 (hits, Friction, interface decay). */
  shift: number;
  /** Additive screen flash 0..1 and its colour. */
  flash: number;
  flashColor: THREE.Color;
  /** 0..1 fade to black (level change, death). */
  fade: number;
}

export interface Pipeline {
  render(): void;
  controls: PostControls;
}

/** Post stack in the fixed order of GAME.md: (ao), bloom, (grading), then the screen-space finish. */
export function createPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: Pick<Quality, 'bloom'>,
): Pipeline {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');

  const uShift = uniform(LOOK.rgbShiftBase);
  const uFlash = uniform(0);
  const uFlashColor = uniform(new THREE.Color(0xffffff));
  const uFade = uniform(0);

  const bloomed = quality.bloom
    ? color.add(bloom(color, LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold))
    : color;
  const out = rgbShift(bloomed, uShift, 0.6);

  // Vignette: darker corners pull the eye to the fight in the middle.
  const d = screenUV.sub(0.5).length();
  const vig = float(1).sub(smoothstep(0.35, 0.85, d).mul(LOOK.vignette));
  const graded = (out as unknown as Node<'vec4'>).rgb.mul(vig).add(uFlashColor.mul(uFlash));
  pipeline.outputNode = mix(graded, vec3(0, 0, 0), uFade);

  const controls: PostControls = { shift: 0, flash: 0, flashColor: new THREE.Color(0xffffff), fade: 0 };
  return {
    controls,
    render: () => {
      uShift.value = LOOK.rgbShiftBase + controls.shift * 0.012;
      uFlash.value = controls.flash;
      uFlashColor.value.copy(controls.flashColor);
      uFade.value = controls.fade;
      pipeline.render();
    },
  };
}
