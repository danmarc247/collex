import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TILESET_LANDMARKS } from '../../../src/game/view/level/murals';
import { TILESETS } from '../../../src/game/view/level/tilesets';

describe('Tileset Mural & Landmark Registry', () => {
  const allTilesetIds = Object.keys(TILESETS);

  it('defines an entry for every single TilesetId', () => {
    for (const id of allTilesetIds) {
      expect(TILESET_LANDMARKS[id as keyof typeof TILESET_LANDMARKS]).toBeDefined();
    }
  });

  it('verifies every mapped landmark GLB exists on disk', () => {
    for (const [id, entry] of Object.entries(TILESET_LANDMARKS)) {
      expect(entry.landmarkGlb).toBeDefined();
      const relativePath = entry.landmarkGlb.replace(/^\//, '');
      const absolutePath = path.resolve(process.cwd(), 'public', relativePath);
      const exists = fs.existsSync(absolutePath);
      expect(exists, `Landmark GLB for ${id} missing at ${absolutePath}`).toBe(true);
    }
  });

  it('verifies every mapped mural WebP exists on disk', () => {
    for (const [id, entry] of Object.entries(TILESET_LANDMARKS)) {
      if (entry.muralWebp) {
        const relativePath = entry.muralWebp.replace(/^\//, '');
        const absolutePath = path.resolve(process.cwd(), 'public', relativePath);
        const exists = fs.existsSync(absolutePath);
        expect(exists, `Mural WebP for ${id} missing at ${absolutePath}`).toBe(true);
      }
    }
  });
});
