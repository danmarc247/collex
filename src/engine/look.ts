import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { film } from 'three/addons/tsl/display/FilmNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { lensflare } from 'three/addons/tsl/display/LensflareNode.js';
import { rgbShift } from 'three/addons/tsl/display/RGBShiftNode.js';
import {
  abs,
  cos,
  Fn,
  float,
  If,
  mix,
  pass,
  renderOutput,
  screenUV,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { glowAbove } from './glow';
import { type GradeParams, NEUTRAL_GRADE } from './grade';
import { createGradeNode } from './gradeNode';
import type { Quality, TierName } from './quality';
import { createShaderKeeper } from './shaderKeeper';

/**
 * The one place that sets tone mapping, exposure, shadow type and the post stack.
 * Values follow GAME.md, Quality bar, Look. A change here is a look change: it needs the
 * reference gallery and the owner's sign-off (skill look-and-lighting).
 *
 * Stack order (each step is switched by the quality tier):
 *   scene -> ambient occlusion -> bloom (+ lens ghosts) -> depth of field
 *         -> colour-channel split -> grain -> vignette, flash -> anti-aliasing
 */
export const LOOK = {
  toneMapping: THREE.ACESFilmicToneMapping,
  exposure: 1.0,
  /**
   * `from`: light up to here never glows (./glow.ts). Measured: with 2.4 no floor or paint glows.
   * `resolutionScale`: matches Three.js r188 `BloomNode._resolutionScale` default (0.5).
   * `lowResolutionScale`: subtle non-test fill-rate step-down (0.35) for `low` tier or `mid` under adaptive scale < 0.9.
   */
  bloom: {
    strength: 0.16,
    radius: 0.14,
    threshold: 0.96,
    from: 2.4,
    resolutionScale: 0.5,
    lowResolutionScale: 0.35,
  },
  /** Ambient occlusion: sample radius in metres and how strongly it darkens, 0..1. */
  ao: { radius: 0.65, scale: 1.25, thickness: 1, strength: 0.9, resolutionScale: 0.5 },
  /** Depth of field: metres around the focus that stay sharp, and blur size. */
  dof: { focalLength: 11, bokeh: 1.6 },
  flares: { threshold: 0.97, samples: 3, spacing: 0.24, strength: 0.05 },
  grain: 0.16,
  /** Darkening toward the screen corners, 0..1. */
  vignette: NEUTRAL_GRADE.vignette,
  /** Zero resting chromatic blur — only triggers on heavy hits/friction. */
  rgbShiftBase: 0,
} as const;

export function applyLook(renderer: THREE.WebGPURenderer): void {
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
}

/** Waves of the Collapse corridor in radians a second. Together they stay at 2.5 full-screen flashes a second. */
export const CORRIDOR = { x: 7, y: 5 } as const;

/** Live controls of the post stack. Written by the game from feedback, never by materials. */
export interface PostControls {
  gradeTarget?: GradeParams;
  gradeBlend?: number;
  /** Extra colour-channel split, 0..1 (hits, Friction, interface decay). */
  shift: number;
  /** Additive screen flash 0..1 and its colour. */
  flash: number;
  flashColor: THREE.Color;
  /** Distance from the camera to the point that stays sharp, metres. */
  focus: number;
  /** finale collapse Sequence progress 0..1 (0 = off, 1 = optical whiteout at 48s). */
  collapse: number;
  /** Collapse snap 0..1 (0 = off, 0..0.9 = hairline cyan dot collapse, 1 = pure #000000). */
  collapseSnap: number;
  /** Elapsed collapse time in seconds (drives prism corridor motion). */
  collapseTime: number;
  /** 0..1, the calm Collapse's fade to black. */
  collapseFade?: number;
  /** Current adaptive viewport scale (0..1); used for dynamic bloom resolution scaling on non-test mid tier. */
  adaptiveScale?: number;
  /** Temporarily dip renderer exposure during climax power-dip/VFX beats (0 restores LOOK.exposure). */
  setClimaxExposureDip?(amount: number): void;
}

export interface Pipeline {
  render(): void;
  /**
   * Compiles every shader the frame can need: all materials now in the scene, for the target the
   * scene is really drawn to, and both output graphs. Call behind the loading screen.
   */
  warm(): Promise<void>;
  /** Frees internal render targets, post-pass materials, RTT nodes, and held shader references. Idempotent. */
  dispose(): void;
  controls: PostControls;
  /** Names of the steps that are active, in order. For the debug overlay and tests. */
  steps: readonly string[];
  /** MSAA samples of the scene pass's render target, as the renderer set it up (0 before the first render). */
  readonly samples: number;
  /** Active bloom pass resolution scale (0 when bloom is disabled). */
  readonly bloomResolutionScale: number;
}

export type PostQuality = Pick<Quality, 'bloom'> & {
  grade?: boolean;
  /** Keep default 0.5 bloom resolution scale in test mode for 100% golden screenshot parity. */
  testMode?: boolean;
} & Partial<Pick<Quality, 'tier' | 'ao' | 'dof' | 'flares' | 'grain' | 'fxaa' | 'msaaSamples'>>;

/**
 * Resolves the `BloomNode` resolution scale (`setResolutionScale` in Three.js r188).
 * Test mode always stays at the default 0.5 for golden parity; non-test `low`/`minimal`
 * (when bloom is enabled) and `mid` under `adaptiveScale < 0.9` step down to 0.35.
 */
export function bloomResolutionScale(
  tier: TierName | undefined,
  testMode: boolean,
  adaptiveScale = 1,
): number {
  if (testMode) return LOOK.bloom.resolutionScale;
  if (tier === 'minimal' || tier === 'low') return LOOK.bloom.lowResolutionScale;
  if (tier === 'mid' && adaptiveScale < 0.9) return LOOK.bloom.lowResolutionScale;
  return LOOK.bloom.resolutionScale;
}

function isTestSearch(): boolean {
  const search = typeof globalThis !== 'undefined' ? globalThis.location?.search : '';
  return typeof search === 'string' && new URLSearchParams(search).get('test') === '1';
}

type V4 = Node<'vec4'>;
const v4 = (n: unknown) => n as V4;

interface Disposable {
  dispose(): void;
}
interface MaybeRTT {
  isRTTNode?: boolean;
  dispose?: () => void;
}

const warmedEffectRenderers = new WeakSet<THREE.WebGPURenderer>();

export function createPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: PostQuality,
): Pipeline {
  // One pipeline per output graph, both kept compiled. Swapping `outputNode` on a single pipeline
  // rebuilds its shader each time, which froze the game on every hit taken and every crit.
  const restPipeline = new THREE.RenderPipeline(renderer);
  const effectPipeline = new THREE.RenderPipeline(renderer);
  // MSAA is the tier's choice, never the renderer's default (PassNode would copy renderer.samples).
  const scenePass = pass(scene, camera, { samples: quality.msaaSamples ?? 0 });
  const disposables = new Set<Disposable>([restPipeline, effectPipeline, scenePass]);
  const trackRTT = (node: { textureNode?: unknown }): void => {
    const tex = node.textureNode as MaybeRTT | undefined;
    if (tex?.isRTTNode && typeof tex.dispose === 'function') disposables.add(tex as Disposable);
  };
  const color = scenePass.getTextureNode('output');
  const steps: string[] = ['scene'];

  const uShift = uniform(LOOK.rgbShiftBase);
  const uFlash = uniform(0);
  const uFlashColor = uniform(new THREE.Color(0xffffff));
  const uFocus = uniform(21);
  const uCollapse = uniform(0);
  const uCollapseSnap = uniform(0);
  const uCollapseTime = uniform(0);
  const uCollapseFade = uniform(0);

  const grade = quality.grade === false ? null : createGradeNode(quality.bloom);
  let current = NEUTRAL_GRADE;
  let out: V4 = v4(color);

  if (quality.ao) {
    const aoPass = ao(scenePass.getTextureNode('depth'), null as unknown as Node, camera);
    disposables.add(aoPass);
    aoPass.radius.value = LOOK.ao.radius;
    aoPass.scale.value = LOOK.ao.scale;
    aoPass.thickness.value = LOOK.ao.thickness;
    aoPass.resolutionScale = LOOK.ao.resolutionScale;
    const occlusion = mix(float(1), aoPass.getTextureNode().r, LOOK.ao.strength);
    out = v4(vec4(out.rgb.mul(occlusion), out.a));
    steps.push('ao');
  }

  const inTestMode = quality.testMode ?? isTestSearch();
  let glowNode: ReturnType<typeof bloom> | null = null;
  let currentBloomScale = bloomResolutionScale(quality.tier, inTestMode, 1);
  let bloomTex: THREE.TextureNode | null = null;
  if (quality.bloom) {
    const glow = bloom(out, LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold);
    glow.setResolutionScale(currentBloomScale);
    glowNode = glow;
    disposables.add(glow);
    glow.highPassFn = glowAbove(LOOK.bloom.from);
    bloomTex = (glow as unknown as { getTextureNode(): THREE.TextureNode }).getTextureNode();
    let lit = out.add(grade ? vec4(grade.tint(v4(glow).rgb), v4(glow).a) : glow);
    steps.push('bloom');
    if (quality.flares) {
      const ghosts = lensflare(bloomTex, {
        threshold: float(LOOK.flares.threshold),
        ghostSamples: float(LOOK.flares.samples),
        ghostSpacing: float(LOOK.flares.spacing),
      });
      disposables.add(ghosts);
      trackRTT(ghosts);
      lit = lit.add(v4(ghosts).mul(LOOK.flares.strength));
      steps.push('flares');
    }
    out = v4(lit);
  }

  if (quality.dof) {
    const dofNode = dof(out, scenePass.getViewZNode(), uFocus, LOOK.dof.focalLength, LOOK.dof.bokeh);
    disposables.add(dofNode);
    trackRTT(dofNode);
    out = v4(dofNode);
    steps.push('dof');
  }

  if (grade) {
    out = v4(vec4(grade.apply(out.rgb), out.a));
    steps.push('grade');
  }

  // Two output graphs share the scene/AO/bloom/DoF prefix:
  // - `restOutput` skips `rgbShift` (and its RTT pass + 3 texture samples) as well as
  //   collapse and snap math when all effect uniforms are 0 (identical pixels at rest).
  // - `effectOutput` runs `rgbShift` and gates each collapse/snap block behind a uniform `If`
  //   so combat shifts never pay for collapse/snap trigonometry.
  steps.push('shift');
  if (quality.grain) steps.push('grain');
  steps.push('vignette');

  const centered = screenUV.sub(0.5);
  const d = centered.length();
  const edge = grade ? uniform(0.88) : null;
  const vig = float(1).sub(smoothstep(0.38, edge ?? 0.88, d).mul(grade?.vignette ?? LOOK.vignette));

  const restBase: V4 = quality.grain ? v4(film(out, float(LOOK.grain))) : out;
  const restPicture = vec4(restBase.rgb.mul(vig).add(uFlashColor.mul(uFlash)), 1);

  // On the standard production path (!ao && !dof && !flares), sample `sceneTex` (+ `bloomTex`)
  // inline at the 3 shifted UVs and apply `grade.apply` directly instead of calling `rgbShift(out)`,
  // which allocates an extra full-resolution RTT via `convertToTexture(out)`.
  let shifted: V4;
  if (!quality.ao && !quality.dof && !quality.flares) {
    const baseUV = uv();
    const offset = vec2(Math.cos(0.6), Math.sin(0.6)).mul(uShift);
    const sampleOutAt = (sampleUV: Node<'vec2'>): V4 => {
      let s: V4 = v4(color.sample(sampleUV));
      if (bloomTex) {
        const g = v4(bloomTex.sample(sampleUV));
        s = v4(s.add(grade ? vec4(grade.tint(g.rgb), g.a) : g));
      }
      return grade ? v4(vec4(grade.apply(s.rgb), s.a)) : s;
    };
    shifted = v4(
      Fn(() => {
        const cr = sampleOutAt(baseUV.add(offset));
        const cga = sampleOutAt(baseUV);
        const cb = sampleOutAt(baseUV.sub(offset));
        return vec4(cr.r, cga.g, cb.b, cga.a);
      })(),
    );
  } else {
    const shiftedNode = rgbShift(out, uShift, 0.6);
    trackRTT(shiftedNode);
    shifted = v4(shiftedNode);
  }
  const effectBase: V4 = quality.grain ? v4(film(shifted, float(LOOK.grain))) : shifted;

  const effectPicture = Fn(() => {
    const color = effectBase.rgb.mul(vig).add(uFlashColor.mul(uFlash)).toVar();

    // finale collapse Sequence (Design Bible Section 9):
    // Phase A (Sodium Burn -> arterial crimson), Phase B (monochrome slit & edge bleed), Phase C (optical whiteout).
    If(uCollapse.greaterThan(0), () => {
      const cProg = uCollapse;
      const phaseA = smoothstep(0.0, 0.35, cProg);
      const phaseB = smoothstep(0.32, 0.72, cProg);
      const phaseC = smoothstep(0.65, 1.0, cProg);
      const sodiumBurn = vec3(1.0, 0.7, 0.28)
        .mul(float(1).sub(phaseB))
        .add(vec3(1.0, 0.14, 0.26).mul(phaseB));
      const slit = smoothstep(0.08, 0.0, abs(centered.y)).mul(phaseB);
      const corridor = sin(abs(centered.x).mul(38).sub(uCollapseTime.mul(CORRIDOR.x)))
        .mul(0.5)
        .add(0.5)
        .mul(
          cos(centered.y.mul(22).add(uCollapseTime.mul(CORRIDOR.y)))
            .mul(0.5)
            .add(0.5),
        );
      const silverTrace = mix(
        vec3(0.88, 0.9, 0.92),
        vec3(0.1, 0.88, 0.82),
        smoothstep(
          0.55,
          0.95,
          sin(uCollapseTime.mul(5.3).add(d.mul(12)))
            .mul(0.5)
            .add(0.5),
        ),
      );
      const burned = mix(color, color.mul(sodiumBurn).add(sodiumBurn.mul(0.28)), phaseA.mul(0.75));
      const bleached = burned
        .add(vec3(0.96, 0.96, 0.97).mul(slit.mul(1.8)))
        .add(silverTrace.mul(corridor).mul(phaseB.mul(1.4)));
      const overexposed = bleached.add(vec3(0.96, 0.96, 0.97).mul(phaseC.mul(phaseC).mul(5.5)));
      const shown = mix(color, overexposed, smoothstep(0.0, 0.01, cProg));
      color.assign(shown.mul(float(1).sub(uCollapseFade)));
    });

    // The Snap: hairline cyan streak shrinking to a single pixel dot, then pure #000000.
    If(uCollapseSnap.greaterThan(0), () => {
      const snapW = float(0.5)
        .mul(float(1).sub(smoothstep(0.0, 0.85, uCollapseSnap)))
        .max(0.0012);
      const snapH = float(0.012)
        .mul(float(1).sub(smoothstep(0.0, 0.9, uCollapseSnap)))
        .max(0.0018);
      const lineMask = smoothstep(snapW, snapW.mul(0.35), abs(centered.x))
        .mul(smoothstep(snapH, snapH.mul(0.35), abs(centered.y)))
        .mul(float(1).sub(smoothstep(0.88, 0.96, uCollapseSnap)));
      const snapColor = vec3(0.1, 0.95, 0.9).mul(lineMask.mul(3.5));
      color.assign(mix(color, snapColor, smoothstep(0.0, 0.02, uCollapseSnap)));
    });

    return vec4(color, 1);
  })();

  let restOutput: V4;
  let effectOutput: V4;
  if (quality.fxaa) {
    // FXAA needs tone-mapped sRGB input: convert here and switch off the pipeline's own transform.
    restPipeline.outputColorTransform = false;
    effectPipeline.outputColorTransform = false;
    const restFxaa = fxaa(renderOutput(restPicture));
    const effectFxaa = fxaa(renderOutput(effectPicture));
    trackRTT(restFxaa);
    trackRTT(effectFxaa);
    restOutput = v4(restFxaa);
    effectOutput = v4(effectFxaa);
    steps.push('fxaa');
  } else {
    restOutput = v4(restPicture);
    effectOutput = v4(effectPicture);
  }
  restPipeline.outputNode = restOutput;
  effectPipeline.outputNode = effectOutput;

  const MIN_CLIMAX_EXPOSURE = 0.45;
  const setClimaxExposureDip = (amount: number): void => {
    const clampedDip = Number.isFinite(amount) && amount > 0 ? amount : 0;
    renderer.toneMappingExposure = Math.max(MIN_CLIMAX_EXPOSURE, LOOK.exposure - clampedDip);
  };

  const controls: PostControls = {
    gradeTarget: NEUTRAL_GRADE,
    gradeBlend: 1,
    shift: 0,
    flash: 0,
    flashColor: new THREE.Color(0xffffff),
    focus: 21,
    collapse: 0,
    collapseSnap: 0,
    collapseTime: 0,
    setClimaxExposureDip,
  };
  const shaders = createShaderKeeper(renderer);
  let warmed = false;
  let hidden = false;
  let disposed = false;
  const reveal = (): void => {
    if (!hidden) return;
    renderer.domElement.style.opacity = '';
    hidden = false;
  };
  return {
    controls,
    steps,
    get samples() {
      return scenePass.renderTarget.samples;
    },
    get bloomResolutionScale() {
      return glowNode ? glowNode.getResolutionScale() : 0;
    },
    async warm() {
      if (disposed) return;
      // What is compiled here includes everything that waits hidden: nobody may see it. Not every
      // path to a level has a loading screen, so the canvas itself stays out of sight until `render`.
      renderer.domElement.style.opacity = '0';
      hidden = true;
      try {
        await (scenePass as unknown as { compileAsync(r: THREE.WebGPURenderer): Promise<void> }).compileAsync(
          renderer,
        );
        if (disposed) {
          reveal();
          return;
        }
        // The post passes and shadow maps compile only when they are drawn.
        // One browser frame each: a scene pass draws once per frame, and each pipeline draws it in a
        // render context of its own, so sharing a frame would leave the second context cold. On
        // WebGPU a second round settles materials whose key changes once they have been built
        // (bloom). On WebGL 2 it was measured to compile nothing, so it is left out there.
        // Warm `effectPipeline` once per renderer (retained by ShaderKeeper); subsequent transitions
        // only need to warm `restPipeline` for the new level's materials.
        const settle = quality.bloom && !(renderer.backend as { isWebGLBackend?: boolean }).isWebGLBackend;
        const warmEffect = !warmedEffectRenderers.has(renderer);
        const round = warmEffect ? [restPipeline, effectPipeline] : [restPipeline];
        for (const p of settle ? [...round, ...round] : round) {
          await new Promise(requestAnimationFrame);
          if (disposed) {
            reveal();
            return;
          }
          p.render();
        }
        if (warmEffect) warmedEffectRenderers.add(renderer);
        shaders.keep();
        warmed = true;
      } catch (reason) {
        // No frame may follow, so nothing else would bring the canvas back.
        reveal();
        throw reason;
      }
    },
    render: () => {
      if (disposed) return;
      if (glowNode) {
        const nextScale = bloomResolutionScale(quality.tier, inTestMode, controls.adaptiveScale ?? 1);
        if (nextScale !== currentBloomScale) {
          currentBloomScale = nextScale;
          glowNode.setResolutionScale(nextScale);
        }
      }
      const target = controls.gradeTarget ?? NEUTRAL_GRADE;
      if (grade && target !== current) {
        grade.update(target);
        if (edge) edge.value = target === NEUTRAL_GRADE ? 0.88 : 0.69;
        current = target;
      }
      uShift.value =
        LOOK.rgbShiftBase + controls.shift * 0.012 + controls.collapse * controls.collapse * 0.42;
      uFlash.value = controls.flash;
      uFlashColor.value.copy(controls.flashColor);
      uFocus.value = controls.focus;
      uCollapse.value = controls.collapse;
      uCollapseSnap.value = controls.collapseSnap;
      uCollapseTime.value = controls.collapseTime;
      uCollapseFade.value = controls.collapseFade ?? 0;
      const wantEffect = uShift.value > 0 || controls.collapse > 0 || controls.collapseSnap > 0;
      (wantEffect ? effectPipeline : restPipeline).render();
      if (warmed) reveal();
      warmed = false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      warmed = false;
      warmedEffectRenderers.delete(renderer);
      renderer.toneMappingExposure = LOOK.exposure;
      reveal();
      for (const item of disposables) item.dispose();
      disposables.clear();
      shaders.dispose();
    },
  };
}
