/**
 * Gets every sound of a place ready while the loading screen is up: the echo of rooms and halls, the noises, the
 * generated sounds and the recordings. Left for play, each of these held up a picture at its first use.
 */
import type { SampleBank } from './samples/bank';

/** Milliseconds of work in one go; then the page may do something else. */
const SLICE = 8;
/** Longest wait for recordings on a slow line. What is later arrives during play, as a file only. */
const FILES_WAIT = 4000;

export interface ReadyParts {
  /** Heavy steps that belong together, one after the other. */
  readonly echo: readonly (() => void)[];
  /** Makes one generated sound. False when none is left. */
  readonly make: () => boolean;
  readonly samples?: Pick<SampleBank, 'open' | 'stats' | 'warm'>;
}

const breath = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export async function readySounds(parts: ReadyParts, stopped: () => boolean): Promise<void> {
  const { samples } = parts;
  samples?.open();
  const until = performance.now() + FILES_WAIT;
  for (const step of parts.echo) {
    step();
    await breath();
    if (stopped()) return;
  }
  const all = async (step: () => boolean): Promise<void> => {
    for (let more = true; more && !stopped(); await breath()) {
      const end = performance.now() + SLICE;
      do more = step();
      while (more && performance.now() < end);
    }
  };
  await all(parts.make);
  while (samples && samples.stats().loading > 0 && performance.now() < until && !stopped()) {
    samples.warm();
    await breath();
  }
  if (samples) await all(samples.warm);
}
