import { NoGraphicsError } from '../engine/graphicsSupport';

export interface CrashText {
  title: string;
  hint: string;
}

/** What the crash overlay tells the player about a failure. */
export function crashText(reason: unknown): CrashText {
  if (reason instanceof NoGraphicsError)
    return {
      title: 'This browser cannot show 3D graphics.',
      hint: 'The game needs WebGPU or WebGL 2. Turn on hardware acceleration in the browser settings, update the browser, or try another one.',
    };
  return {
    title: 'System fault detected.',
    hint: 'An unexpected fault occurred. Reloading usually resolves it.',
  };
}
