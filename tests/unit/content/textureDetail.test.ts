import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';

const root = 'public/assets';

function ktx2Size(path: string): [number, number] {
  const buf = readFileSync(path);
  return [buf.readUInt32LE(20), buf.readUInt32LE(24)];
}

async function worldTexelDensities(file: string): Promise<Map<string, number>> {
  const reader = await modelReader();
  const doc = await reader.read(file);
  const out = new Map<string, number>();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    let area3d = 0;
    let areaUv = 0;
    let tw = 0;
    let th = 0;
    for (const prim of mesh.listPrimitives()) {
      const tex = prim.getMaterial()?.getBaseColorTexture();
      if (tex) [tw, th] = tex.getSize() ?? [0, 0];
      const pos = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_0');
      if (!pos || !uv) continue;
      const idx = prim.getIndices();
      const tc = (idx ? idx.getCount() : pos.getCount()) / 3;
      const transform = (p: number[]): [number, number, number] => {
        const [x, y, z] = [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0];
        return [
          (m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[8] ?? 0) * z + (m[12] ?? 0),
          (m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[9] ?? 0) * z + (m[13] ?? 0),
          (m[2] ?? 0) * x + (m[6] ?? 0) * y + (m[10] ?? 0) * z + (m[14] ?? 0),
        ];
      };
      for (let t = 0; t < tc; t++) {
        const i0 = idx ? idx.getScalar(t * 3) : t * 3;
        const i1 = idx ? idx.getScalar(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getScalar(t * 3 + 2) : t * 3 + 2;
        const p0 = transform(pos.getElement(i0, []));
        const p1 = transform(pos.getElement(i1, []));
        const p2 = transform(pos.getElement(i2, []));
        const u0 = uv.getElement(i0, []);
        const u1 = uv.getElement(i1, []);
        const u2 = uv.getElement(i2, []);
        const ax = p1[0] - p0[0];
        const ay = p1[1] - p0[1];
        const az = p1[2] - p0[2];
        const bx = p2[0] - p0[0];
        const by = p2[1] - p0[1];
        const bz = p2[2] - p0[2];
        area3d += 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
        areaUv +=
          0.5 *
          Math.abs(
            ((u1[0] ?? 0) - (u0[0] ?? 0)) * ((u2[1] ?? 0) - (u0[1] ?? 0)) -
              ((u2[0] ?? 0) - (u0[0] ?? 0)) * ((u1[1] ?? 0) - (u0[1] ?? 0)),
          );
      }
    }
    if (area3d > 0 && tw > 0 && th > 0) out.set(node.getName(), Math.sqrt((areaUv * tw * th) / area3d));
  }
  return out;
}

test('world textures retain full detail and inventory portraits retain their native render', async () => {
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' });
  for (const file of files.filter((f) => f.endsWith('.webp'))) {
    const { width, height } = await sharp(`${root}/${file}`).metadata();
    if (file.startsWith('arsenal/')) expect([width, height], file).toEqual([512, 512]);
    else if (/^characters\/(crew|op_.+)_maps\.webp$/.test(file))
      expect([width, height], file).toEqual([2048, file.endsWith('/crew_maps.webp') ? 6144 : 1024]);
    else if (file.startsWith('murals/')) {
      expect(width ?? 0, file).toBeGreaterThanOrEqual(1536);
      expect(height ?? 0, file).toBeGreaterThanOrEqual(768);
    } else if (/^textures\/forge_drafting_vellum_(color|normal|orm)\.webp$/.test(file)) {
      expect([width, height], file).toEqual([2048, 2048]);
      expect(ktx2Size(`${root}/${file.replace(/\.webp$/, '.ktx2')}`), `${file} ktx2`).toEqual([2048, 2048]);
    } else if (file === 'field/wear.webp') expect([width, height], file).toEqual([2048, 2048]);
    else if (file === 'field/grain.webp') expect([width, height], file).toEqual([1536, 3072]);
    else if (file === 'field/inventory.webp') expect([width, height], file).toEqual([2560, 1024]);
    else if (/^field\/arsenal_(color|relief)\.webp$/.test(file))
      expect([width, height], file).toEqual([3072, 1536]);
    else if (/^field\/arsenal_(color|relief)_mid\.webp$/.test(file))
      expect([width, height], file).toEqual([2048, 1024]);
    else expect(Math.max(width ?? 0, height ?? 0), file).toBeGreaterThanOrEqual(1024);
  }
});

test('wall and floor video projections stay at 1280x640 or larger', () => {
  for (const file of readdirSync(`${root}/transmissions`).filter((f) => f.endsWith('.webm'))) {
    const out = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height',
        '-of',
        'csv=p=0',
        `${root}/transmissions/${file}`,
      ],
      { encoding: 'utf8' },
    ).trim();
    const [w, h] = out.split(',').map(Number);
    expect(w ?? 0, file).toBeGreaterThanOrEqual(1280);
    expect(h ?? 0, file).toBeGreaterThanOrEqual(640);
  }
});

test('baked colour, surface, relief and light maps keep their detail inside the GLB', async () => {
  const reader = await modelReader();
  for (const dir of ['landmarks', 'devices', 'props', 'field', 'arsenal']) {
    for (const file of readdirSync(`${root}/${dir}`).filter((f) => f.endsWith('.glb'))) {
      const doc = await reader.read(`${root}/${dir}/${file}`);
      const min =
        dir === 'devices' && file === 'gallery.glb'
          ? 2048
          : dir === 'devices' && file === 'foundry.glb'
            ? 1536
            : 1024;
      for (const texture of doc.getRoot().listTextures()) {
        const expected = texture.getName() === 'Light' ? 1024 : min;
        expect(
          Math.min(...(texture.getSize() ?? [0, 0])),
          `${file} ${texture.getName()}`,
        ).toBeGreaterThanOrEqual(expected);
      }
    }
  }
});

test('devices and hub stations meet minimum world-space texel density after UV packing', async () => {
  const gallery = await worldTexelDensities(`${root}/devices/gallery.glb`);
  for (const name of ['archPillar', 'archBeam', 'plinth']) {
    expect(gallery.get(name) ?? 0, `gallery:${name}`).toBeGreaterThanOrEqual(135);
  }
  const foundry = await worldTexelDensities(`${root}/devices/foundry.glb`);
  for (const name of ['post', 'projector']) {
    expect(foundry.get(name) ?? 0, `foundry:${name}`).toBeGreaterThanOrEqual(256);
  }
  for (const file of [
    'grit_station_salvage_press.glb',
    'grit_station_supply_locker.glb',
    'grit_station_telemetry_rack.glb',
    'grit_station_workbench.glb',
  ]) {
    const densities = await worldTexelDensities(`${root}/props/${file}`);
    const min = Math.min(...densities.values());
    expect(min, file).toBeGreaterThanOrEqual(155);
  }
});
