import { type SampleScope, SOUND_PACKS, sampleFiles } from './manifest';

function unpack(bytes: ArrayBuffer, paths: string[]) {
  const view = new DataView(bytes);
  const ranges = new Map<string, [number, number]>();
  let next = 0;
  for (const path of paths) {
    const size = view.getUint32(next, true);
    next += 4;
    if (!size || next + size > bytes.byteLength) throw Error('Invalid recording length');
    ranges.set(path, [next, next + size]);
    next += size;
  }
  if (next !== bytes.byteLength) throw Error('Unexpected sound pack size');
  // decodeAudioData detaches its input, including on repeated playback after eviction.
  return (path: string) => {
    const range = ranges.get(path);
    return range ? bytes.slice(...range) : null;
  };
}

type Read = (path: string) => Promise<ArrayBuffer>;
export function createSampleReader(read: Read, packs = SOUND_PACKS): Read {
  const readers = new Map<string, Read>();
  for (const scope of Object.keys(packs) as SampleScope[]) {
    const url = packs[scope];
    if (!url) continue;
    const paths = sampleFiles(scope);
    let pending: Promise<ReturnType<typeof unpack> | null> | undefined;
    const get: Read = async (path) => {
      pending ??= read(url)
        .then((bytes) => unpack(bytes, paths))
        .catch(() => null);
      const clip = await pending;
      return clip?.(path) ?? read(path);
    };
    for (const path of paths) readers.set(path, get);
  }
  return (path) => (readers.get(path) ?? read)(path);
}
