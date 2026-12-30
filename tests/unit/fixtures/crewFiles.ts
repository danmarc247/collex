/** Reads the bodies of the walking crew from disk, where a browser would fetch them. */
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadHubCrew } from '../../../src/game/view/actors/hubNpcView';

export async function crewFromDisk(): Promise<void> {
  const fetched = GLTFLoader.prototype.loadAsync;
  GLTFLoader.prototype.loadAsync = async function (this: GLTFLoader, url: string) {
    const bytes = new Uint8Array(await readFile(`public/${url.replace(/^\//, '')}`));
    return this.parseAsync(bytes.buffer, '');
  };
  try {
    await loadHubCrew();
  } finally {
    GLTFLoader.prototype.loadAsync = fetched;
  }
}
