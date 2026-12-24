import type { OrbitalGlitchFrame } from './orbitalGlitchVariants';

/** Takes the glitch out of a sampled frame and leaves the slow turn (setting *Reduce flashing*). */
export function calmGlitchFrame(frame: OrbitalGlitchFrame): void {
  frame.glitchIntensity = 0;
  frame.jitterX = 0;
  frame.jitterY = 0;
  frame.noiseAmp = 0;
  frame.shearOffset = 0;
  frame.chromaShift = 0;
  frame.dropoutMask = 0;
}
