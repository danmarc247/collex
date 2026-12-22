import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const CLIPS = ['Idle', 'Walk', 'Run', 'Attack', 'Hit_A', 'Death_A'];

/** Clip names of a GLB, read from its JSON chunk. */
function clipsOf(file: string): string[] {
  const bytes = readFileSync(file);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as {
    animations?: { name: string }[];
  };
  return (json.animations ?? []).map((a) => a.name);
}

function modelsIn(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.glb'))
    .map((f) => join(dir, f));
}

describe('animations of enemies and bosses', () => {
  const models = ['public/assets/enemies', 'public/assets/bosses'].flatMap(modelsIn);

  test('there are models to check', () => {
    expect(models.length).toBeGreaterThan(20);
  });

  test.each(models)('%s has every clip', (file) => {
    expect(clipsOf(file)).toEqual(expect.arrayContaining(CLIPS));
  });
});
