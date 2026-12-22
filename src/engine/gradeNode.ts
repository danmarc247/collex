import { mix, smoothstep, uniform, vec3 } from 'three/tsl';
import { type Node, Vector3 } from 'three/webgpu';
import { type GradeParams, NEUTRAL_GRADE, normalizedTint } from './grade';

export function createGradeNode(bloom: boolean) {
  const vector = () => uniform(new Vector3());
  const lift = vector(),
    gain = vector(),
    shadow = vector(),
    highlight = vector();
  const bloomTint = bloom ? vector() : null;
  // pow(x, 1) can round by one output code. Preserve the exact scene sample for neutral frames.
  const neutral = uniform(1);
  const exponent = uniform(1),
    saturation = uniform(1),
    split = uniform(0),
    bleach = uniform(0);
  const vignette = uniform(NEUTRAL_GRADE.vignette);
  function update(g: GradeParams) {
    lift.value.set(...g.lift);
    gain.value.set(...g.gain);
    shadow.value.set(...normalizedTint(g.shadowTint));
    highlight.value.set(...normalizedTint(g.highlightTint));
    bloomTint?.value.set(...g.bloomTint);
    neutral.value = g === NEUTRAL_GRADE ? 1 : 0;
    exponent.value = 1 / g.gamma;
    saturation.value = g.saturation;
    split.value = g.split;
    bleach.value = g.bleach;
    vignette.value = g.vignette;
  }
  update(NEUTRAL_GRADE);
  function apply(input: Node<'vec3'>) {
    const weights = vec3(0.2126, 0.7152, 0.0722);
    const scaled = input.mul(gain);
    const base = scaled
      .add(lift.mul(scaled.clamp(0, 1).oneMinus()))
      .max(0)
      .pow(vec3(exponent));
    const l = base.dot(weights);
    const saturated = mix(vec3(l), base, saturation);
    const shadows = mix(saturated, shadow.mul(l), split.mul(smoothstep(0, 0.35, l).oneMinus()));
    const toned = mix(shadows, highlight.mul(l), split.mul(smoothstep(0.35, 1, l)));
    const grey = toned.dot(weights).mul(1.6).sub(0.108).max(0);
    return mix(mix(toned, vec3(grey), bleach).max(0), input, neutral);
  }
  return {
    update,
    apply,
    bloomTint,
    vignette,
    tint: (glow: Node<'vec3'>) => (bloomTint ? glow.mul(bloomTint) : glow),
  };
}
