/**
 * Loads the recorded sounds of a Sector and hands out one variant per play. Everything that is not
 * ready yields `undefined`, and the engine plays the generated sound of the same name instead.
 */
import { respond } from '../sectorAcoustics';
import { mulberry32 } from '../spatial';
import { SAMPLES, type SampleDef, type SampleScope, sampleFile } from './manifest';

const PITCH_VAR = 0.03;
const LOADS_AT_ONCE = 4;

export interface SampleBankOptions {
  context: BaseAudioContext;
  read: (path: string) => Promise<ArrayBuffer>;
  table?: Readonly<Record<string, SampleDef>>;
  seed?: number;
}

/** What the engine needs to play a recording instead of a generated buffer. */
export interface SampleTake {
  buffer: AudioBuffer;
  gain: number;
  pitchVar: number;
}

interface Loaded {
  def: SampleDef;
  /** By variant while they load, in whatever order they arrive. */
  files: (AudioBuffer | undefined)[];
  /** All that could be decoded, once no file is open any more. */
  dry: AudioBuffer[];
  /** With the answer of the current place, filled on demand. */
  placed: (AudioBuffer | undefined)[];
  /** Files still on their way. */
  open: number;
  last: number;
}

export type SampleBank = ReturnType<typeof createSampleBank>;

export function createSampleBank({ context, read, table = SAMPLES, seed = 0x50f7 }: SampleBankOptions) {
  const rnd = mulberry32(seed);
  const sounds = new Map<string, Loaded>();
  let queue: { name: string; sound: Loaded; variant: number }[] = [];
  let active = 0;
  let opened = false;
  let sector = 0;
  let preview: string | undefined;
  let needsWarm = false;
  let place: string | undefined;

  const wanted = (name: string, scope: SampleScope) => {
    if (name === preview) return true;
    const def = table[name];
    if (def?.reviewOnly || (def?.place && def.place !== place)) return false;
    return scope === 'core' || scope === `sector-${sector}`;
  };

  function pump(): void {
    while (active < LOADS_AT_ONCE) {
      const job = queue.shift();
      if (!job) return;
      active++;
      const { name, sound, variant } = job;
      void read(sampleFile(name, sound.def, variant))
        .then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => {
          sound.files[variant - 1] = buffer;
        })
        // Missing or damaged: the generated sound stays.
        .catch(() => {})
        .finally(() => {
          if (--sound.open === 0) {
            sound.dry = sound.files.filter((b) => b !== undefined);
            needsWarm = true;
          }
          active--;
          pump();
        });
    }
  }

  function refresh(): void {
    if (!opened) return;
    for (const [name, { def }] of sounds) if (!wanted(name, def.scope)) sounds.delete(name);
    queue = queue.filter(({ name, sound }) => sounds.get(name) === sound);
    for (const [name, def] of Object.entries(table)) {
      if (!wanted(name, def.scope) || sounds.has(name)) continue;
      const sound: Loaded = { def, files: [], dry: [], placed: [], open: def.variants, last: -1 };
      sounds.set(name, sound);
      for (let variant = 1; variant <= def.variants; variant++) queue.push({ name, sound, variant });
    }
    // The sound of this very place comes first: its boss may stand close to the door.
    queue.sort((a, b) => Number(Boolean(b.sound.def.place)) - Number(Boolean(a.sound.def.place)));
    pump();
  }

  /** The recording as it sounds in this place: the same answer that generated sounds get. */
  function inPlace(name: string, sound: Loaded, i: number): AudioBuffer {
    const ready = sound.placed[i];
    if (ready) return ready;
    const dry = sound.dry[i] as AudioBuffer;
    if (sound.def.stereo) {
      sound.placed[i] = dry;
      return dry;
    }
    const data = dry.getChannelData(0);
    const wet = respond(data, dry.sampleRate, name, place);
    let buffer = dry;
    if (wet !== data) {
      buffer = context.createBuffer(1, wet.length, dry.sampleRate);
      buffer.getChannelData(0).set(wet);
    }
    sound.placed[i] = buffer;
    return buffer;
  }

  /** A sound with variants needs two of them, or it would follow itself. */
  const ready = (s: Loaded) => s.dry.length >= Math.min(2, s.def.variants);
  const take = (name: string, s: Loaded, i: number): SampleTake => ({
    buffer: inPlace(name, s, i),
    gain: s.def.gain,
    pitchVar: s.def.pitchVar ?? PITCH_VAR,
  });

  return {
    /** After the first click: nothing is downloaded for a title that nobody touches. */
    open(): void {
      if (opened) return;
      opened = true;
      refresh();
    },
    enter(nextSector: number, nextPlace: string | undefined): void {
      if (nextSector === sector && nextPlace === place) return;
      if (nextPlace !== place) {
        for (const s of sounds.values()) s.placed = [];
        needsWarm = true;
      }
      place = nextPlace;
      sector = nextSector;
      refresh();
    },
    pick(name: string): SampleTake | undefined {
      const s = sounds.get(name);
      if (!s || s.def.reviewOnly || !ready(s)) return undefined;
      const n = s.dry.length;
      s.last = s.last < 0 || n === 1 ? Math.floor(rnd() * n) : (s.last + 1 + Math.floor(rnd() * (n - 1))) % n;
      return take(name, s, s.last);
    },
    preview(name: string): void {
      if (name === preview) return;
      preview = name;
      refresh();
    },
    /** One chosen variant, for the review place. */
    variant(name: string, index: number): SampleTake | undefined {
      const s = sounds.get(name);
      return s && ready(s) ? take(name, s, index % s.dry.length) : undefined;
    },
    /** Prepares one variant for this place. False when nothing is left to do. */
    warm(): boolean {
      if (!needsWarm) return false;
      for (const [name, s] of sounds) {
        if (!ready(s)) continue;
        for (let i = 0; i < s.dry.length; i++) {
          if (s.placed[i]) continue;
          inPlace(name, s, i);
          return true;
        }
      }
      needsWarm = false;
      return false;
    },
    stats(): { decoded: number; loading: number } {
      let decoded = 0;
      for (const s of sounds.values()) decoded += s.dry.length;
      return { decoded, loading: queue.length + active };
    },
    dispose(): void {
      opened = false;
      queue = [];
      sounds.clear();
    },
  };
}
