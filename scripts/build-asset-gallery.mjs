#!/usr/bin/env node
/**
 * Generates ASSETS_GALLERY.md by scanning public/assets/{textures,murals,props,bosses,enemies,landmarks,characters}
 * and reading the live registries in src/game/view/level/tilesets.ts, murals.ts, sector1.ts through sector5.ts,
 * floorSurfaces.ts, src/game/view/actors/bossSpecs.ts, and src/engine/assets/manifest.ts.
 *
 * Safe to run repeatedly: `node scripts/build-asset-gallery.mjs`
 */
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(ROOT, 'public', 'assets');
const OUT_FILE = path.join(ROOT, 'ASSETS_GALLERY.md');

/**
 * Strips TypeScript types from a repository file, applies optional source transforms
 * (e.g. stubbing runtime imports or re-exporting internal symbols), and imports it as ESM.
 */
async function importTsData(relPath, transform = (s) => s) {
  const absPath = path.join(ROOT, relPath);
  const tsSource = fs.readFileSync(absPath, 'utf8');
  const jsSource = transform(stripTypeScriptTypes(tsSource, { mode: 'strip' }));
  const url = `data:text/javascript;base64,${Buffer.from(jsSource, 'utf8').toString('base64')}`;
  return import(url);
}

/** Extracts a balanced-brace block starting at `prefix` (e.g. `export const props =`). */
function extractBlock(jsSource, prefix) {
  const start = jsSource.indexOf(prefix);
  if (start === -1) throw new Error(`Missing "${prefix}"`);
  const braceStart = jsSource.indexOf('{', start);
  if (braceStart === -1) throw new Error(`Missing "{" for "${prefix}"`);
  let depth = 0;
  for (let i = braceStart; i < jsSource.length; i++) {
    if (jsSource[i] === '{') depth++;
    else if (jsSource[i] === '}') {
      depth--;
      if (depth === 0) return jsSource.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed block for "${prefix}"`);
}

const fmtHex = (n) => `\`#${n.toString(16).padStart(6, '0').toUpperCase()}\``;
const fmtKb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const fmtMb = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

function scanFiles(subdir, ext) {
  const dir = path.join(ASSETS_DIR, subdir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true })
    .map((file) => file.split(path.sep).join('/'))
    .filter((f) => f.endsWith(ext))
    .sort((a, b) => a.localeCompare(b))
    .map((file) => {
      const abs = path.join(dir, file);
      const bytes = fs.statSync(abs).size;
      return {
        file,
        relPath: `public/assets/${subdir}/${file}`,
        bytes,
      };
    });
}

function scanTextures() {
  const files = scanFiles('textures', '.webp');
  const sets = new Map();
  for (const entry of files) {
    const m = entry.file.match(/^(.+)_(color|normal|orm|emissive)\.webp$/);
    if (!m) continue;
    const [, id, mapKind] = m;
    if (!sets.has(id)) {
      sets.set(id, { id, maps: {}, totalBytes: 0 });
    }
    const rec = sets.get(id);
    rec.maps[mapKind] = entry;
    rec.totalBytes += entry.bytes;
  }
  return [...sets.values()].sort((a, b) => a.id.localeCompare(b.id));
}

// Load live registries
const { SECTORS, TILESET_IDS, TILESET_META } = await importTsData('src/shared/tilesets.ts');
const { TILESETS } = await importTsData('src/game/view/level/tilesets.ts', (js) =>
  js
    .replace(
      /import\s*\{[^}]*\}\s*from\s*['"][./]*shared\/tilesets['"];?/,
      `const SECTORS = ${JSON.stringify(SECTORS)}, TILESET_IDS = ${JSON.stringify(TILESET_IDS)}, TILESET_META = ${JSON.stringify(TILESET_META)}, resolveSharedTileset = () => 'corroded_noir';`,
    )
    .replace(/export\s*\{[^}]*\}\s*from\s*['"][./]*shared\/tilesets['"];?/g, ''),
);
const { TILESET_LANDMARKS } = await importTsData('src/game/view/level/murals.ts');
const TILESET_PROPS = {};
for (const n of [1, 2, 3, 4, 5]) {
  const { props } = await importTsData(`src/game/sectors/sector${n}.ts`, (js) =>
    extractBlock(js, 'export const props ='),
  );
  Object.assign(TILESET_PROPS, props);
}
const { TILESET_FLOOR } = await importTsData('src/game/view/level/floor/floorSurfaces.ts', (js) =>
  js.replace(/import \* as THREE from ['"]three\/webgpu['"];?/, 'const THREE = { Color: class {} };'),
);
const { wallSurfaceFor } = await importTsData('src/game/view/level/walls/wallSurface.ts');
const { ELITE_SIZE, KIND_SIZE } = await importTsData('src/sim/enemies/speciesBody.ts');
const { BOSS_SIZE } = await importTsData('src/game/view/actors/tuning.ts', (js) =>
  js.replace(
    /import .* from '[./]*sim\/enemies';/,
    `const ELITE_SIZE = ${JSON.stringify(ELITE_SIZE)}, KIND_SIZE = ${JSON.stringify(KIND_SIZE)};`,
  ),
);
const { bossSpecForTileset, bossSpecForSector } = await importTsData(
  'src/game/view/actors/bossSpecs.ts',
  (js) =>
    js
      .replace(/import .* from '\.\.\/level\/tilesets';/, `const SECTORS = ${JSON.stringify(SECTORS)};`)
      .replace(/import .* from '\.\/tuning';/, `const BOSS_SIZE = ${JSON.stringify(BOSS_SIZE)};`),
);
const { CHARACTERS, ANIMS, SURFACES } = await importTsData('src/engine/assets/manifest.ts');

// Scan disk assets
const textureSets = scanTextures();
const bossFiles = scanFiles('bosses', '.glb');
const enemyFiles = scanFiles('enemies', '.glb');
const landmarkFiles = scanFiles('landmarks', '.glb');
const propFiles = scanFiles('props', '.glb');
const characterFiles = scanFiles('characters', '.glb');
const fieldFiles = [...scanFiles('field', '.webp'), ...scanFiles('field', '.glb')];
const films = scanFiles('transmissions', '.webm');
const muralFiles = scanFiles('murals', '.webp');
const patternFiles = scanFiles('patterns', '.webp');
/** Everything the lists above leave out: weapons, floor devices, towers and the maps of figures. */
const listedFiles = new Set(
  [
    bossFiles,
    enemyFiles,
    landmarkFiles,
    propFiles,
    characterFiles,
    fieldFiles,
    films,
    muralFiles,
    patternFiles,
  ]
    .flat()
    .map((f) => f.relPath),
);
const otherFiles = ['.glb', '.webp', '.webm']
  .flatMap((ext) => scanFiles('.', ext))
  .map((f) => ({ ...f, relPath: `public/assets/${f.file}` }))
  .filter((f) => !listedFiles.has(f.relPath) && !f.file.startsWith('textures/'));

const fileSizeByRel = new Map(
  [...bossFiles, ...enemyFiles, ...landmarkFiles, ...propFiles, ...characterFiles].map((f) => [
    f.relPath,
    f.bytes,
  ]),
);

const sumBytes = (list) => list.reduce((acc, item) => acc + (item.bytes ?? item.totalBytes ?? 0), 0);

// Reverse indexes
const landmarkUsage = new Map();
for (const tid of TILESET_IDS) {
  const entry = TILESET_LANDMARKS[tid];
  if (entry?.landmarkGlb) {
    const file = path.basename(entry.landmarkGlb);
    if (!landmarkUsage.has(file)) landmarkUsage.set(file, []);
    landmarkUsage.get(file).push(tid);
  }
}

const propUsage = new Map();
for (const tid of TILESET_IDS) {
  const specs = TILESET_PROPS[tid] ?? [];
  for (const [slot, propId] of specs) {
    const file = `${propId}.glb`;
    if (!propUsage.has(file)) propUsage.set(file, new Set());
    propUsage.get(file).add(`${tid}:${slot}`);
  }
}

// Build boss metadata lookup from bossSpecs.ts
const bossMetaByFile = new Map();
for (const inst of [1, 2, 3, 4, 5]) {
  const spec = bossSpecForSector(inst);
  bossMetaByFile.set(path.basename(spec.glbPath), {
    ...spec,
    assignment: `Sector ${inst}`,
  });
}
const finaleBoss = bossSpecForTileset('wet_room_finale');
bossMetaByFile.set(path.basename(finaleBoss.glbPath), {
  ...finaleBoss,
  assignment: 'Sector V Finale (`wet_room_finale`)',
});

// Build floor/wall texture set usage
const floorSetUsage = new Map();
const wallSetUsage = new Map();
for (const tid of TILESET_IDS) {
  const tsSpec = TILESETS[tid];
  const fl = TILESET_FLOOR[tid]?.set;
  const wl = wallSurfaceFor(tsSpec);
  if (fl) {
    if (!floorSetUsage.has(fl)) floorSetUsage.set(fl, []);
    floorSetUsage.get(fl).push(tid);
  }
  if (wl) {
    if (!wallSetUsage.has(wl)) wallSetUsage.set(wl, []);
    wallSetUsage.get(wl).push(tid);
  }
}

const textureCount = textureSets.reduce((count, set) => count + Object.keys(set.maps).length, 0);
const totalAssetBytes =
  sumBytes(textureSets) +
  sumBytes(bossFiles) +
  sumBytes(enemyFiles) +
  sumBytes(landmarkFiles) +
  sumBytes(propFiles) +
  sumBytes(characterFiles) +
  sumBytes(muralFiles) +
  sumBytes(fieldFiles) +
  sumBytes(patternFiles) +
  sumBytes(films) +
  sumBytes(otherFiles);

const lines = [];
const push = (...args) => lines.push(...args);

push(
  '# COLLEX // SECTOR ZERO ASSET GALLERY',
  '',
  '> Auto-generated by [`scripts/build-asset-gallery.mjs`](scripts/build-asset-gallery.mjs) from `public/assets/` and live game registries (`tilesets.ts`, `murals.ts`, `sector1.ts through sector5.ts`, `floorSurfaces.ts`, `bossSpecs.ts`, `manifest.ts`).',
  '> Regenerate anytime with `node scripts/build-asset-gallery.mjs`.',
  '',
  '## 1. Asset Inventory Overview',
  '',
  '| Category | Directory / Source | Count | Disk Footprint | Notes |',
  '|---|---|---:|---:|---|',
  `| PBR Texture Sets | \`public/assets/textures/\` | ${textureSets.length} (${textureCount} maps) | ${fmtMb(sumBytes(textureSets))} | Scanned and generated sets with packed ORM and optional emission |`,
  `| Sectors & Tilesets | \`src/game/view/level/tilesets.ts\` | ${SECTORS.length} / ${TILESET_IDS.length} | — | 5 Outpost Hubs + 16 Zones (incl. Finale) |`,
  `| Hero & Character Rigs | \`public/assets/characters/\` + \`heroMesh.ts\` | ${characterFiles.length} GLBs (+ Unit K-04 rig) | ${fmtMb(sumBytes(characterFiles))} | Unit K-04, the people of the Outposts, one shared skeleton and its 51 clips |`,
  `| Sector Bosses | \`public/assets/bosses/\` | ${bossFiles.length} | ${fmtKb(sumBytes(bossFiles))} | 5 Sector Sovereigns + Finale Sovereign |`,
  `| Enemy Part Kits | \`public/assets/enemies/\` | ${enemyFiles.length} | ${fmtMb(sumBytes(enemyFiles))} | Hard-surface & bio-mechanical combat units |`,
  `| Biome Landmarks | \`public/assets/landmarks/\` | ${landmarkFiles.length} | ${fmtMb(sumBytes(landmarkFiles))} | Monumental focal structures per sector |`,
  `| Environment Props | \`public/assets/props/\` | ${propFiles.length} | ${fmtMb(sumBytes(propFiles))} | Environment and sector props |`,
  `| Light Wall Pictures | \`public/assets/murals/\` | ${muralFiles.length} | ${fmtKb(sumBytes(muralFiles))} | Pictures of the landmark light walls: ${muralFiles.map((f) => `\`${f.file}\``).join(', ')} |`,
  `| Surface maps and sculptures | \`public/assets/field/\` | ${fieldFiles.length} | ${fmtMb(sumBytes(fieldFiles))} | Engraving, alloy, suspended heads |`,
  `| Relief patterns | \`public/assets/patterns/\` | ${patternFiles.length} | ${fmtMb(sumBytes(patternFiles))} | Fine relief on walls, landmark plates and machine housings |`,
  `| Silent projections | \`public/assets/transmissions/\` | ${films.length} | ${fmtMb(sumBytes(films))} | Shared wall and floor films |`,
  `| Weapons, floor devices, towers and figure maps | \`public/assets/\` | ${otherFiles.length} | ${fmtMb(sumBytes(otherFiles))} | Listed in 5.6 |`,
  `| **Total Packaged Assets** | \`public/assets/\` | **${textureCount + characterFiles.length + bossFiles.length + enemyFiles.length + landmarkFiles.length + propFiles.length + muralFiles.length + fieldFiles.length + patternFiles.length + films.length + otherFiles.length} files** | **${fmtMb(totalAssetBytes)}** | WebGPU + WebGL 2 compatible |`,
  '',
);

// 2. PBR Textures
push(
  '## 2. PBR Surface Library (`public/assets/textures/`)',
  '',
  `Color map previews across all **${textureSets.length}** PBR texture sets (${textureCount} WebP maps: \`_color\`, \`_normal\`, \`_orm\` and optional \`_emissive\`):`,
  '',
  '| Color Map Preview | Surface ID | Tile Scale | Maps | Set Size | Assigned Floor / Wall Tilesets |',
  '|---|---|---:|---|---:|---|',
);
for (const tex of textureSets) {
  const colorEntry = tex.maps.color;
  const manifestSpec = SURFACES[tex.id];
  const tile = manifestSpec ? `${manifestSpec.tile}m` : 'custom';
  const mapList = ['color', 'normal', 'orm', 'emissive'].filter((k) => Boolean(tex.maps[k])).join(' / ');
  const floorList = floorSetUsage.get(tex.id) ?? [];
  const wallList = wallSetUsage.get(tex.id) ?? [];
  const usageParts = [];
  if (floorList.length > 0) usageParts.push(`Floor: ${floorList.map((t) => `\`${t}\``).join(', ')}`);
  if (wallList.length > 0) usageParts.push(`Wall: ${wallList.map((t) => `\`${t}\``).join(', ')}`);
  if (usageParts.length === 0) {
    usageParts.push(manifestSpec ? 'Kit / Architectural detail' : 'Supplemental PBR scan');
  }
  const preview = colorEntry ? `![${tex.id}](${colorEntry.relPath})` : '—';
  push(
    `| ${preview} | \`${tex.id}\` | ${tile} | \`${mapList}\` | ${fmtKb(tex.totalBytes)} | ${usageParts.join('<br>')} |`,
  );
}
push('');

// 3. 5-Sector / 21-Tileset Showcase
push(
  '## 3. 5-Sector / 21-Tileset Visual Showcase',
  '',
  'Complete architectural matrix across all **5 Sectors** (**5 Outpost Hubs** + **16 Combat Zones**, including the Sector V Finale):',
  '',
);

for (const inst of SECTORS) {
  const orderedIds = [
    { id: inst.hub, role: 'OUTPOST' },
    ...inst.zones.map((z) => ({ id: z, role: 'ZONE' })),
    ...(inst.finale ? [{ id: inst.finale, role: 'FINALE' }] : []),
  ];
  push(
    `### ${inst.name}`,
    '',
    '| Role | Tileset | Palette Hexes (`bg` / `floor` / `wall` / `accent1` / `accent2`) | Floor PBR & Mode | Wall PBR & Mode | Landmark GLB | Prop Set (8 Slots) |',
    '|---|---|---|---|---|---|---|',
  );
  for (const { id, role } of orderedIds) {
    const tsSpec = TILESETS[id];
    const floorSpec = TILESET_FLOOR[id];
    const wallSet = wallSurfaceFor(tsSpec);
    const lmEntry = TILESET_LANDMARKS[id];
    const lmFile = lmEntry ? path.basename(lmEntry.landmarkGlb) : '—';
    const lmBytes = lmEntry ? fileSizeByRel.get(`public${lmEntry.landmarkGlb}`) : undefined;
    const props = TILESET_PROPS[id] ?? [];
    const palette = [
      fmtHex(tsSpec.bgColor),
      fmtHex(tsSpec.floorTint),
      fmtHex(tsSpec.wallTint),
      fmtHex(tsSpec.primaryAccent),
      fmtHex(tsSpec.secondaryAccent),
    ].join(' ');
    const modeTag = tsSpec.whiteMode ? 'HIGH-KEY' : 'NOIR';
    const floorCell = `\`${floorSpec?.set ?? '—'}\` (${tsSpec.floorMode})`;
    const wallCell = `\`${wallSet}\` (${tsSpec.wallMode})`;
    const lmCell = lmBytes ? `\`${lmFile}\` (${fmtKb(lmBytes)})` : `\`${lmFile}\``;
    const propCell = props.map(([slot, pId]) => `\`${slot}\`: \`${pId}\``).join('<br>');
    push(
      `| **${role}** (${modeTag}) | **${tsSpec.label}**<br>\`${id}\` | ${palette} | ${floorCell} | ${wallCell} | ${lmCell} | ${propCell} |`,
    );
  }
  push('');
}

// 4. GLB Catalogs
push(
  '## 4. 3D GLB Asset Catalogs',
  '',
  '### 5.1 Hero & Character Rigs (`public/assets/characters/`)',
  '',
  '- **Hero — Unit K-04 (`src/game/view/actors/heroMesh.ts`):** Lean 7.5-head couture-sci-fi silhouette mounted on an articulated skeleton (`hero-rig.ts`) driven by `anim_medium.glb` (51 animation clips). Built with glossy ceramic white spherical helmet & pitch-black bubble visor, matte charcoal carapace & crimson-lined split coat-tails, asymmetric arterial-crimson pauldron, and brushed titanium/bronze hardware.',
  '',
  '| File | Role / Type | Height | Clips / Notes | Size |',
  '|---|---|---:|---|---:|',
);
for (const c of characterFiles) {
  const id = path.basename(c.file, '.glb');
  const spec = CHARACTERS[id];
  if (c.file === 'anim_medium.glb') {
    const clips = ANIMS.medium?.clips?.length ?? 0;
    push(
      `| \`${c.file}\` | Shared Skeletal Animation Bank | — | ${clips} locomotion, combat & interaction clips | ${fmtKb(c.bytes)} |`,
    );
  } else {
    const roleNote =
      id === 'rig_medium' ? 'Skeleton shared by all figures, without a body' : 'Person of the Outposts';
    push(
      `| \`${c.file}\` | \`${id}\` | ${spec ? `${spec.height.toFixed(2)}m` : '—'} | ${roleNote} | ${fmtKb(c.bytes)} |`,
    );
  }
}
push('');

// 5.2 Bosses
push(
  `### 5.2 Sector Bosses (${bossFiles.length} GLBs in \`public/assets/bosses/\`)`,
  '',
  '| File | Sovereign Title | Assignment | Target Height | Accent Hex | Size |',
  '|---|---|---|---:|---|---:|',
);
for (const b of bossFiles) {
  const meta = bossMetaByFile.get(b.file);
  push(
    `| \`${b.file}\` | **${meta?.title ?? '—'}** | ${meta?.assignment ?? '—'} | ${meta ? `${meta.targetHeight.toFixed(2)}m` : '—'} | ${meta ? fmtHex(meta.accentColor) : '—'} | ${fmtKb(b.bytes)} |`,
  );
}
push('');

// 5.3 Enemies
push(
  `### 5.3 Enemy Part Kits (${enemyFiles.length} GLBs in \`public/assets/enemies/\`)`,
  '',
  '| File | Use | Size |',
  '|---|---|---:|',
);
for (const e of enemyFiles) push(`| \`${e.file}\` | Part kit of a named enemy | ${fmtKb(e.bytes)} |`);
push('');

// 5.4 Landmarks
push(
  `### 5.4 Biome Landmarks (${landmarkFiles.length} GLBs in \`public/assets/landmarks/\`)`,
  '',
  '| File | Assigned Tilesets | Size |',
  '|---|---|---:|',
);
for (const l of landmarkFiles) {
  const used = landmarkUsage.get(l.file) ?? [];
  push(
    `| \`${l.file}\` | ${used.length > 0 ? used.map((t) => `\`${t}\``).join(', ') : 'Supplemental architectural landmark'} | ${fmtKb(l.bytes)} |`,
  );
}
push('');

// 5.5 Props
push(
  `### 5.5 Environment & Sector Props (${propFiles.length} GLBs in \`public/assets/props/\`)`,
  '',
  '| File | Family | Tileset Slot Assignments | Size |',
  '|---|---|---|---:|',
);
for (const p of propFiles) {
  const family = p.file.startsWith('grit_station') ? 'Blender station' : 'Blender field prop';
  const used = [...(propUsage.get(p.file) ?? [])];
  const summary =
    used.length > 0
      ? `${used.length} tileset slots (${[...new Set(used.map((u) => u.split(':')[1]))].join(', ')})`
      : 'Standalone sci-fi kit prop';
  push(`| \`${p.file}\` | ${family} | ${summary} | ${fmtKb(p.bytes)} |`);
}
push('');

push(
  '### 5.6 Field materials, sculpture, silent projections, weapons and devices',
  '',
  '| File | Size |',
  '|---|---:|',
);
for (const item of [...fieldFiles, ...patternFiles, ...films, ...otherFiles])
  push(`| \`${item.relPath}\` | ${fmtKb(item.bytes)} |`);
push('');
fs.writeFileSync(OUT_FILE, `${lines.join('\n')}\n`, 'utf8');
console.log(
  `Generated ${path.relative(ROOT, OUT_FILE)}: ${textureSets.length} PBR sets, ${TILESET_IDS.length} tilesets, ${characterFiles.length} character GLBs, ${bossFiles.length} bosses, ${enemyFiles.length} enemies, ${landmarkFiles.length} landmarks, ${propFiles.length} props.`,
);
