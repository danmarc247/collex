import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { film } from 'three/addons/tsl/display/FilmNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { lensflare } from 'three/addons/tsl/display/LensflareNode.js';
import { rgbShift } from 'three/addons/tsl/display/RGBShiftNode.js';
import { float, mix, pass, screenUV, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import {
  type CollapseControls,
  collapseBlackout,
  collapseGrade,
  createCollapseUniforms,
  idleCollapse,
} from './fx/collapse';
import type { Quality } from './quality';

/**
 * The one place that sets tone mapping, exposure, shadow type and the post stack.
 * Values follow GAME.md, Quality bar, Look. A change here is a look change: it needs the
 * reference gallery and the owner's sign-off (skill look-and-lighting).
 *
 * Stack order (each step is switched by the quality tier):
 *   scene -> ambient occlusion -> bloom (+ lens ghosts) -> depth of field
 *         -> colour-channel split -> grain -> grade -> collapse -> vignette, flash, fade
 *         -> anti-aliasing
 *
 * The collapse step (Act IV finale, engine/fx/collapse.ts) is always listed but costs nothing
 * until `controls.collapse.on` is set: the pipeline then swaps to an output graph that holds it.
 */
export const LOOK = {
  toneMapping: THREE.NeutralToneMapping,
  exposure: 1.0,
  bloom: { strength: 0.55, radius: 0.55, threshold: 0.8 },
  /** Ambient occlusion: sample radius in metres and how strongly it darkens, 0..1. */
  ao: { radius: 0.6, scale: 1.2, thickness: 1, strength: 0.85, resolutionScale: 0.5 },
  /** Depth of field: metres around the focus that stay sharp, and blur size. */
  dof: { focalLength: 11, bokeh: 1.6 },
  flares: { threshold: 0.9, samples: 3, spacing: 0.28, strength: 0.18 },
  grain: 0.22,
  /**
   * Colour grade, applied in linear light before tone mapping: cold shadows, warm highlights,
   * a contrast curve around mid grey and a little extra saturation so neon carries the frame.
   */
  grade: {
    contrast: 1.18,
    pivot: 0.18,
    saturation: 1.12,
    shadowTint: [0.72, 0.94, 1.12],
    highlightTint: [1.1, 1.0, 0.86],
    /** Luminance where the shadow tint has faded out, and where the highlight tint starts. */
    shadowEnd: 0.22,
    highlightStart: 0.55,
  },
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
  renderer.shadowMap.type = THREE.PCFShadowMap;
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
  /** Distance from the camera to the point that stays sharp, metres. */
  focus: number;
  /** The Collapse sequence step. Off (`on: false`) outside the finale. */
  collapse: CollapseControls;
}

export interface Pipeline {
  render(): void;
  controls: PostControls;
  /** Names of the steps that are active, in order. For the debug overlay and tests. */
  steps: readonly string[];
}

export type PostQuality = Pick<Quality, 'bloom'> &
  Partial<Pick<Quality, 'ao' | 'dof' | 'flares' | 'grain' | 'fxaa'>>;

type V4 = Node<'vec4'>;
const v4 = (n: unknown) => n as V4;

export function createPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: PostQuality,
): Pipeline {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  const steps: string[] = ['scene'];

  const uShift = uniform(LOOK.rgbShiftBase);
  const uFlash = uniform(0);
  const uFlashColor = uniform(new THREE.Color(0xffffff));
  const uFade = uniform(0);
  const uFocus = uniform(21);

  let out: V4 = v4(color);

  if (quality.ao) {
    const aoPass = ao(scenePass.getTextureNode('depth'), null as unknown as Node, camera);
    aoPass.radius.value = LOOK.ao.radius;
    aoPass.scale.value = LOOK.ao.scale;
    aoPass.thickness.value = LOOK.ao.thickness;
    aoPass.resolutionScale = LOOK.ao.resolutionScale;
    const occlusion = mix(float(1), aoPass.getTextureNode().r, LOOK.ao.strength);
    out = v4(vec4(out.rgb.mul(occlusion), out.a));
    steps.push('ao');
  }

  if (quality.bloom) {
    const glow = bloom(out, LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold);
    let lit = out.add(glow);
    steps.push('bloom');
    if (quality.flares) {
      const ghosts = lensflare(
        (glow as unknown as { getTextureNode(): THREE.TextureNode }).getTextureNode(),
        {
          threshold: float(LOOK.flares.threshold),
          ghostSamples: float(LOOK.flares.samples),
          ghostSpacing: float(LOOK.flares.spacing),
        },
      );
      lit = lit.add(v4(ghosts).mul(LOOK.flares.strength));
      steps.push('flares');
    }
    out = v4(lit);
  }

  if (quality.dof) {
    out = v4(dof(out, scenePass.getViewZNode(), uFocus, LOOK.dof.focalLength, LOOK.dof.bokeh));
    steps.push('dof');
  }

  out = v4(rgbShift(out, uShift, 0.6));
  steps.push('shift');

  if (quality.grain) {
    out = v4(film(out, float(LOOK.grain)));
    steps.push('grain');
  }

  // Grade: split toning, contrast around mid grey, saturation.
  const G = LOOK.grade;
  const luma = out.rgb.dot(vec3(0.2126, 0.7152, 0.0722));
  const split = out.rgb
    .mul(mix(vec3(...G.shadowTint), vec3(1, 1, 1), smoothstep(0, G.shadowEnd, luma)))
    .mul(mix(vec3(1, 1, 1), vec3(...G.highlightTint), smoothstep(G.highlightStart, 1.4, luma)));
  const curved = split.div(G.pivot).max(0).pow(G.contrast).mul(G.pivot);
  const curvedLuma = curved.dot(vec3(0.2126, 0.7152, 0.0722));
  out = v4(vec4(mix(vec3(curvedLuma, curvedLuma, curvedLuma), curved, G.saturation).max(0), 1));
  steps.push('grade');

  steps.push('collapse');
  const cu = createCollapseUniforms();
  const graded = out;

  // Vignette: darker corners pull the eye to the fight in the middle; then flash and fade.
  const finish = (input: V4): V4 => {
    const d = screenUV.sub(0.5).length();
    const vig = float(1).sub(smoothstep(0.35, 0.85, d).mul(LOOK.vignette));
    const lit = input.rgb.mul(vig).add(uFlashColor.mul(uFlash));
    return v4(vec4(mix(lit, vec3(0, 0, 0), uFade), 1));
  };
  steps.push('vignette');
  const aa = (input: V4): V4 => (quality.fxaa ? v4(fxaa(input)) : input);
  if (quality.fxaa) steps.push('fxaa');

  const plainOutput = aa(finish(graded));
  let collapseOutput: V4 | null = null;
  let collapseShown = false;
  pipeline.outputNode = plainOutput;

  /** Swaps the output graph when the collapse step switches on or off (compiled on first use). */
  const showCollapse = (on: boolean) => {
    if (on === collapseShown) return;
    collapseShown = on;
    if (on && !collapseOutput) collapseOutput = aa(collapseBlackout(finish(collapseGrade(graded, cu)), cu));
    pipeline.outputNode = on && collapseOutput ? collapseOutput : plainOutput;
    pipeline.needsUpdate = true;
  };

  const controls: PostControls = {
    shift: 0,
    flash: 0,
    flashColor: new THREE.Color(0xffffff),
    fade: 0,
    focus: 21,
    collapse: idleCollapse(),
  };
  return {
    controls,
    steps,
    render: () => {
      uShift.value = LOOK.rgbShiftBase + controls.shift * 0.012;
      uFlash.value = controls.flash;
      uFlashColor.value.copy(controls.flashColor);
      uFade.value = controls.fade;
      uFocus.value = controls.focus;
      showCollapse(controls.collapse.on);
      if (controls.collapse.on) cu.set(controls.collapse);
      pipeline.render();
    },
  };
}
