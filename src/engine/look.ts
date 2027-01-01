import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { film } from 'three/addons/tsl/display/FilmNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { lensflare } from 'three/addons/tsl/display/LensflareNode.js';
import {
  convertToTexture,
  dither,
  Fn,
  float,
  pass,
  renderOutput,
  screenUV,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { cardIdle } from './cardIdle';
import { drawCollapse } from './collapseNode';
import { createContactShade } from './contactShade';
import { glowAbove } from './glow';
import { type GradeParams, NEUTRAL_GRADE } from './grade';
import { createGradeNode } from './gradeNode';
import type { BreakFrame } from './pictureBreak';
import { createBreakNode } from './pictureBreakNode';
import { playerEdges, projectPlayer } from './playerEdges';
import type { Quality, TierName } from './quality';
import { createShaderKeeper } from './shaderKeeper';
import type { WoundFrame } from './woundEdge';
import { createWoundNode } from './woundEdgeNode';

/**
 * Tone mapping, exposure, shadow type and the post stack (GAME.md, Quality bar, Look).
 * Stack: scene (with contact shade in its light) -> bloom (+ flares) -> dof -> grade -> shift -> grain -> vignette, flash -> fxaa.
 */
export const LOOK = {
  toneMapping: THREE.ACESFilmicToneMapping,
  exposure: 1.0,
  /** `from`: glow threshold (2.4 keeps floor/paint unbloomed). `lowResolutionScale`: non-test low tier. */
  bloom: {
    strength: 0.16,
    radius: 0.14,
    threshold: 0.96,
    from: 2.4,
    resolutionScale: 0.5,
    lowResolutionScale: 0.35,
  },
  dof: { focalLength: 11, bokeh: 1.6 },
  flares: { threshold: 0.97, samples: 3, spacing: 0.24, strength: 0.05 },
  grain: 0.16,
  vignette: NEUTRAL_GRADE.vignette,
  rgbShiftBase: 0,
} as const;

/** Minimum UV shift (`uShift.value`) needed to enter `effectPipeline`; sub-pixel shifts stay on `restPipeline`. */
export const EFFECT_SHIFT_THRESHOLD = 0.0005;

export function shouldUseEffectPipeline(shiftUv: number, collapse: number, collapseSnap: number): boolean {
  return shiftUv > EFFECT_SHIFT_THRESHOLD || collapse > 0 || collapseSnap > 0;
}

export function applyLook(renderer: THREE.WebGPURenderer): void {
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Dark gradients without bands: half a step of a fixed pattern per pixel. It never moves, and black stays black.
  renderer.dithering = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
}

/** Live controls of the post stack. Written by the game from feedback, never by materials. */
export interface PostControls {
  player?: { x: number; z: number };
  gradeTarget?: GradeParams;
  gradeBlend?: number;
  /** The whole picture torn by a critical hit on the player, and the colour of its seams. */
  pictureBreak?: Readonly<BreakFrame>;
  tornColor?: number;
  /** Red rim after a hit on the player. */
  wound?: Readonly<WoundFrame>;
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
  /** Wait for uploads and draws of the actual entry pose after warm-up. */
  waitForGPU?(): Promise<void>;
  /** Frees internal render targets, post-pass materials, RTT nodes, and held shader references. Idempotent. */
  dispose(): void;
  /** Contact shade in this place, on tiers that have it. Off where no sky light falls. Call before `warm`. */
  useContactShade?(on: boolean): void;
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
 * Test mode and `mid`+ tiers stay at a steady 0.5 (no runtime RT reallocation or bloom pop
 * when adaptiveScale fluctuates); non-test `low`/`minimal` (when bloom is enabled) use 0.35.
 */
export function bloomResolutionScale(
  tier: TierName | undefined,
  testMode: boolean,
  _adaptiveScale = 1,
): number {
  if (testMode) return LOOK.bloom.resolutionScale;
  if (tier === 'minimal' || tier === 'low') return LOOK.bloom.lowResolutionScale;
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
const settledBloomRenderers = new WeakSet<THREE.WebGPURenderer>();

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
  const edges = quality.fxaa ? null : playerEdges(color);
  const sceneAt = (at: Node<'vec2'>): V4 => v4(edges ? edges.sample(at) : color.sample(at));
  let out: V4 = edges ? sceneAt(uv()) : v4(color);

  // Not a step on the finished picture: the shade is part of the light of the materials.
  const depth = scenePass.renderTarget.depthTexture;
  const shade = quality.ao && depth ? createContactShade(depth, camera) : null;
  if (shade) {
    scenePass.contextNode = shade.context;
    disposables.add(shade);
    steps.push('ao');
  }

  const inTestMode = quality.testMode ?? isTestSearch();
  let glowNode: ReturnType<typeof bloom> | null = null;
  let currentBloomScale = bloomResolutionScale(quality.tier, inTestMode, 1);
  let bloomTex: THREE.TextureNode | null = null;
  if (quality.bloom) {
    const glow = bloom(v4(color), LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold);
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
  const wound = createWoundNode();
  const restPicture = vec4(wound.apply(restBase.rgb.mul(vig), uv()).add(uFlashColor.mul(uFlash)), 1);

  // On the standard production path (!dof && !flares), sample `sceneTex` (+ `bloomTex`)
  // inline at the 3 shifted UVs and apply `grade.apply` once on the combined RGB.
  const broken = createBreakNode();
  const offset = vec2(Math.cos(0.6), Math.sin(0.6)).mul(uShift);
  let shifted: V4;
  if (!quality.dof && !quality.flares) {
    const sampleOutAt = (sampleUV: Node<'vec2'>): V4 => {
      let s: V4 = sceneAt(sampleUV);
      if (bloomTex) {
        const g = v4(bloomTex.sample(sampleUV));
        s = v4(s.add(grade ? vec4(grade.tint(g.rgb), g.a) : g));
      }
      return s;
    };
    shifted = v4(
      Fn(() => {
        const baseUV = broken.place(uv()).toVar();
        const cr = sampleOutAt(baseUV.add(offset));
        const cga = sampleOutAt(baseUV);
        const cb = sampleOutAt(baseUV.sub(offset));
        const rgb = vec3(cr.r, cga.g, cb.b);
        return vec4(grade ? grade.apply(rgb) : rgb, cga.a);
      })(),
    );
  } else {
    const picture = convertToTexture(out);
    if (picture.isRTTNode) disposables.add(picture as unknown as Disposable);
    shifted = v4(
      Fn(() => {
        const at = broken.place(uv()).toVar();
        const middle = v4(picture.sample(at));
        return vec4(
          v4(picture.sample(at.add(offset))).r,
          middle.g,
          v4(picture.sample(at.sub(offset))).b,
          middle.a,
        );
      })(),
    );
  }
  const effectBase: V4 = quality.grain ? v4(film(shifted, float(LOOK.grain))) : shifted;

  const effectPicture = Fn(() => {
    const torn = broken.tear(effectBase.rgb, uv()).mul(vig);
    const color = wound.apply(torn, uv()).add(uFlashColor.mul(uFlash)).toVar();

    drawCollapse(color, centered, d, { uCollapse, uCollapseTime, uCollapseFade, uCollapseSnap });

    return vec4(color, 1);
  })();

  let restOutput: V4;
  let effectOutput: V4;
  if (quality.fxaa) {
    // FXAA needs tone-mapped sRGB input: convert here and switch off the pipeline's own transform.
    restPipeline.outputColorTransform = false;
    effectPipeline.outputColorTransform = false;
    const restFxaa = fxaa(renderOutput(restPicture, null, null, false));
    const effectFxaa = fxaa(renderOutput(effectPicture, null, null, false));
    trackRTT(restFxaa);
    trackRTT(effectFxaa);
    // After the smoothing, which would wipe the pattern out again.
    const last = (n: unknown): V4 => (renderer.dithering ? v4(dither(v4(n))) : v4(n));
    restOutput = last(restFxaa);
    effectOutput = last(effectFxaa);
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
    useContactShade: (on) => shade?.use(on),
    steps,
    get samples() {
      return scenePass.renderTarget.samples;
    },
    get bloomResolutionScale() {
      return glowNode ? glowNode.getResolutionScale() : 0;
    },
    waitForGPU: () => cardIdle(renderer),
    async warm() {
      if (disposed) return;
      // What is compiled here includes everything that waits hidden: nobody may see it. Not every
      // path to a level has a loading screen, so the canvas itself stays out of sight until `render`.
      renderer.domElement.style.opacity = '0';
      hidden = true;
      try {
        const isWebGL = Boolean((renderer.backend as { isWebGLBackend?: boolean }).isWebGLBackend);
        // The browser builds shaders asked for this way side by side. Asked for by a draw call it builds them one after
        // the other, and the first seconds of play stood still behind them.
        await (scenePass as unknown as { compileAsync(r: THREE.WebGPURenderer): Promise<void> }).compileAsync(
          renderer,
        );
        if (disposed) {
          reveal();
          return;
        }
        // Post passes & shadow maps compile on draw (1 frame per render context; WebGPU settles bloom once).
        // Warm `effectPipeline` once per renderer (retained by ShaderKeeper); transitions only warm `restPipeline`.
        const settle = quality.bloom && !isWebGL && !settledBloomRenderers.has(renderer);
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
        // What only the draws above could ask for (shadows, the passes of the picture) is still being built.
        await cardIdle(renderer);
        if (disposed) {
          reveal();
          return;
        }
        if (warmEffect) warmedEffectRenderers.add(renderer);
        if (settle) settledBloomRenderers.add(renderer);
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
      wound.set(controls.wound, renderer.domElement.width / Math.max(1, renderer.domElement.height));
      uFocus.value = controls.focus;
      if (edges) projectPlayer(edges.centre, camera, controls.player);
      uCollapse.value = controls.collapse;
      uCollapseSnap.value = controls.collapseSnap;
      uCollapseTime.value = controls.collapseTime;
      uCollapseFade.value = controls.collapseFade ?? 0;
      const torn = broken.set(controls.pictureBreak, controls.tornColor);
      const wantEffect =
        torn || shouldUseEffectPipeline(uShift.value, controls.collapse, controls.collapseSnap);
      (wantEffect ? effectPipeline : restPipeline).render();
      shade?.remember();
      if (warmed) reveal();
      warmed = false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      warmed = false;
      warmedEffectRenderers.delete(renderer);
      settledBloomRenderers.delete(renderer);
      renderer.toneMappingExposure = LOOK.exposure;
      reveal();
      for (const item of disposables) item.dispose();
      disposables.clear();
      shaders.dispose();
    },
  };
}
