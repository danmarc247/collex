declare module 'zzfx' {
  export const ZZFX: {
    audioContext: AudioContext;
    volume: number;
    sampleRate: number;
    play(...p: (number | undefined)[]): AudioBufferSourceNode;
    /** Returns a Float32Array in zzfx 1.4.0 (older versions returned number[]). */
    buildSamples(...p: (number | undefined)[]): Float32Array | number[];
    playSamples(
      samples: (Float32Array | number[])[],
      volumeScale?: number,
      rate?: number,
      pan?: number,
      loop?: boolean,
    ): AudioBufferSourceNode;
  };
  export function zzfx(...p: (number | undefined)[]): AudioBufferSourceNode;
}
