#!/usr/bin/env node
/**
 * Generates ASSETS_GALLERY.md by scanning public/assets/{murals,textures,props,weapons,bosses,enemies,landmarks,characters}
 * and reading the live registries in src/game/view/level/tilesets.ts, murals.ts, tilesetProps.ts,
 * floorSurfaces.ts, src/game/view/actors/{weaponModels,bossModels,enemyModels}.ts, and src/engine/assets/manifest.ts.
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

/** Extracts a balanced-brace block starting at `prefix` (e.g. `function wallSurfaceFor`). */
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
    .readdirSync(dir)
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
    const m = entry.file.match(/^(.+)_(color|normal|orm)\.webp$/);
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
const { INSTALLMENTS, TILESETS, TILESET_IDS } = await importTsData('src/game/view/level/tilesets.ts');
const { TILESET_LANDMARKS } = await importTsData('src/game/view/level/murals.ts');
const { TILESET_PROPS } = await importTsData(
  'src/game/view/level/props/tilesetProps.ts',
  (js) => `${js}\nexport { TILESET_PROPS };`,
);
const { TILESET_FLOOR } = await importTsData('src/game/view/level/floor/floorSurfaces.ts', (js) =>
  js.replace(/import \* as THREE from ['"]three\/webgpu['"];?/, 'const THREE = { Color: class {} };'),
);
const { wallSurfaceFor } = await importTsData(
  'src/game/view/level/index.ts',
  (js) => `export ${extractBlock(js, 'function wallSurfaceFor')}`,
);
const { WEAPON_GLBS } = await importTsData('src/game/view/actors/weaponModels.ts');
const { ENEMY_ARCHETYPE_GLBS, enemyGlbFor } = await importTsData('src/game/view/actors/enemyModels.ts');
const { bossSpecForTileset, bossSpecForInstallment } = await importTsData(
  'src/game/view/actors/bossModels.ts',
  (js) =>
    js
      .replace(/import \{ MeshoptDecoder \} from ['"][^'"]+['"];?/, 'const MeshoptDecoder = {};')
      .replace(/import \{ GLTFLoader \} from ['"][^'"]+['"];?/, 'class GLTFLoader {}')
      .replace(/import \* as THREE from ['"]three\/webgpu['"];?/, 'const THREE = {};')
      .replace(
        /import\s*\{[^}]*INSTALLMENTS[^}]*\}\s*from\s*['"]\.\.\/level\/tilesets['"];?/,
        `const INSTALLMENTS = ${JSON.stringify(INSTALLMENTS)};`,
      ),
);
const { CHARACTERS, ANIMS, SURFACES } = await importTsData('src/engine/assets/manifest.ts');

// Scan disk assets
const muralFiles = scanFiles('murals', '.webp');
const textureSets = scanTextures();
const weaponFiles = scanFiles('weapons', '.glb');
const bossFiles = scanFiles('bosses', '.glb');
const enemyFiles = scanFiles('enemies', '.glb');
const landmarkFiles = scanFiles('landmarks', '.glb');
const propFiles = scanFiles('props', '.glb');
const characterFiles = scanFiles('characters', '.glb');

const fileSizeByRel = new Map(
  [
    ...muralFiles,
    ...weaponFiles,
    ...bossFiles,
    ...enemyFiles,
    ...landmarkFiles,
    ...propFiles,
    ...characterFiles,
  ].map((f) => [f.relPath, f.bytes]),
);

const sumBytes = (list) => list.reduce((acc, item) => acc + (item.bytes ?? item.totalBytes ?? 0), 0);

// Reverse indexes
const muralUsage = new Map();
const landmarkUsage = new Map();
for (const tid of TILESET_IDS) {
  const entry = TILESET_LANDMARKS[tid];
  if (entry?.muralWebp) {
    const file = path.basename(entry.muralWebp);
    if (!muralUsage.has(file)) muralUsage.set(file, []);
    muralUsage.get(file).push(tid);
  }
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

const enemyRoles = ['standin', 'runner', 'enforcer', 'heretic', 'drone'];
const enemyUsage = new Map();
for (const tid of TILESET_IDS) {
  for (const role of enemyRoles) {
    const p = enemyGlbFor(tid, role);
    const file = path.basename(p);
    if (!enemyUsage.has(file)) enemyUsage.set(file, new Set());
    enemyUsage.get(file).add(`${tid} (${role})`);
  }
}

// Build boss metadata lookup from bossModels.ts
const bossMetaByFile = new Map();
for (const inst of [1, 2, 3, 4, 5]) {
  const spec = bossSpecForInstallment(inst);
  bossMetaByFile.set(path.basename(spec.glbPath), {
    ...spec,
    assignment: `Installment ${inst}`,
  });
}
const finaleBoss = bossSpecForTileset('wet_room_finale');
bossMetaByFile.set(path.basename(finaleBoss.glbPath), {
  ...finaleBoss,
  assignment: 'Installment V Finale (`wet_room_finale`)',
});

// Build weapon lookup
const weaponByFile = new Map();
for (const [wc, spec] of Object.entries(WEAPON_GLBS)) {
  weaponByFile.set(path.basename(spec.glb), { weaponClass: wc, ...spec });
}

// Build enemy lookup
const enemyByFile = new Map();
for (const spec of Object.values(ENEMY_ARCHETYPE_GLBS)) {
  enemyByFile.set(spec.filename, spec);
}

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

const totalAssetBytes =
  sumBytes(muralFiles) +
  sumBytes(textureSets) +
  sumBytes(weaponFiles) +
  sumBytes(bossFiles) +
  sumBytes(enemyFiles) +
  sumBytes(landmarkFiles) +
  sumBytes(propFiles) +
  sumBytes(characterFiles);

const lines = [];
const push = (...args) => lines.push(...args);

push(
  '# COLLEX // SECTOR ZERO ASSET GALLERY',
  '',
  '> Auto-generated by [`scripts/build-asset-gallery.mjs`](scripts/build-asset-gallery.mjs) from `public/assets/` and live game registries (`tilesets.ts`, `murals.ts`, `tilesetProps.ts`, `floorSurfaces.ts`, `weaponModels.ts`, `bossModels.ts`, `enemyModels.ts`, `manifest.ts`).',
  '> Regenerate anytime with `node scripts/build-asset-gallery.mjs`.',
  '',
  '## 1. Asset Inventory Overview',
  '',
  '| Category | Directory / Source | Count | Disk Footprint | Notes |',
  '|---|---|---:|---:|---|',
  `| Bespoke Murals | \`public/assets/murals/\` | ${muralFiles.length} | ${fmtMb(sumBytes(muralFiles))} | Embedded sector projection murals (WebP) |`,
  `| Scanned PBR Texture Sets | \`public/assets/textures/\` | ${textureSets.length} (${textureSets.length * 3} maps) | ${fmtMb(sumBytes(textureSets))} | CC0 Color + OpenGL Normal + packed ORM (1K WebP) |`,
  `| Installments & Tilesets | \`src/game/view/level/tilesets.ts\` | ${INSTALLMENTS.length} / ${TILESET_IDS.length} | — | 5 Outpost Hubs + 16 Zones (incl. Finale) |`,
  `| Hero & Character Rigs | \`public/assets/characters/\` + \`heroMesh.ts\` | ${characterFiles.length} GLBs (+ Unit K-04 rig) | ${fmtMb(sumBytes(characterFiles))} | Couture-sci-fi Unit K-04 rig + 9 base rigs + 51-clip animation bank |`,
  `| Weapons | \`public/assets/weapons/\` | ${weaponFiles.length} | ${fmtKb(sumBytes(weaponFiles))} | Industrial sci-fi hardware (Meshopt GLB) |`,
  `| Installment Bosses | \`public/assets/bosses/\` | ${bossFiles.length} | ${fmtKb(sumBytes(bossFiles))} | 5 Installment Sovereigns + Finale Sovereign |`,
  `| Enemy Archetypes | \`public/assets/enemies/\` | ${enemyFiles.length} | ${fmtMb(sumBytes(enemyFiles))} | Hard-surface & bio-mechanical combat units |`,
  `| Biome Landmarks | \`public/assets/landmarks/\` | ${landmarkFiles.length} | ${fmtMb(sumBytes(landmarkFiles))} | Monumental focal structures per sector |`,
  `| Environment Props | \`public/assets/props/\` | ${propFiles.length} | ${fmtMb(sumBytes(propFiles))} | 26 Poly Haven CC0 props + 8 Sci-Fi custom props |`,
  `| **Total Packaged Assets** | \`public/assets/\` | **${muralFiles.length + textureSets.length * 3 + characterFiles.length + weaponFiles.length + bossFiles.length + enemyFiles.length + landmarkFiles.length + propFiles.length} files** | **${fmtMb(totalAssetBytes)}** | WebGPU + WebGL 2 compatible |`,
  '',
);

// 2. Murals
push(
  '## 2. Bespoke Murals (`public/assets/murals/`)',
  '',
  `All **${muralFiles.length}** bespoke WebP murals used for sector projection walls and landmark monoliths:`,
  '',
  '| Preview | File | Size | Assigned Tilesets |',
  '|---|---|---:|---|',
);
for (const m of muralFiles) {
  const used = muralUsage.get(m.file) ?? [];
  push(
    `| ![${m.file}](${m.relPath}) | \`${m.file}\` | ${fmtKb(m.bytes)} | ${used.length > 0 ? used.map((t) => `\`${t}\``).join(', ') : '—'} |`,
  );
}
push('');

// 3. PBR Textures
push(
  '## 3. Scanned PBR Surface Library (`public/assets/textures/`)',
  '',
  `Color map previews across all **${textureSets.length}** PBR texture sets (${textureSets.length * 3} WebP maps: \`_color\`, \`_normal\`, \`_orm\`):`,
  '',
  '| Color Map Preview | Surface ID | Tile Scale | Maps | Set Size | Assigned Floor / Wall Tilesets |',
  '|---|---|---:|---|---:|---|',
);
for (const tex of textureSets) {
  const colorEntry = tex.maps.color;
  const manifestSpec = SURFACES[tex.id];
  const tile = manifestSpec ? `${manifestSpec.tile}m` : 'custom';
  const mapList = ['color', 'normal', 'orm'].filter((k) => Boolean(tex.maps[k])).join(' / ');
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

// 4. 5-Installment / 21-Tileset Showcase
push(
  '## 4. 5-Installment / 21-Tileset Visual Showcase',
  '',
  'Complete architectural matrix across all **5 Installments** (**5 Outpost Hubs** + **16 Combat Zones**, including the Installment V Finale):',
  '',
);

for (const inst of INSTALLMENTS) {
  const orderedIds = [
    { id: inst.hub, role: 'OUTPOST' },
    ...inst.zones.map((z) => ({ id: z, role: 'ZONE' })),
    ...(inst.finale ? [{ id: inst.finale, role: 'FINALE' }] : []),
  ];
  push(
    `### ${inst.name}`,
    '',
    '| Role | Tileset | Palette Hexes (`bg` / `floor` / `wall` / `accent1` / `accent2`) | Floor PBR & Mode | Wall PBR & Mode | Landmark GLB | Mural | Prop Set (8 Slots) |',
    '|---|---|---|---|---|---|---|---|',
  );
  for (const { id, role } of orderedIds) {
    const tsSpec = TILESETS[id];
    const floorSpec = TILESET_FLOOR[id];
    const wallSet = wallSurfaceFor(tsSpec);
    const lmEntry = TILESET_LANDMARKS[id];
    const lmFile = lmEntry ? path.basename(lmEntry.landmarkGlb) : '—';
    const lmBytes = lmEntry ? fileSizeByRel.get(`public${lmEntry.landmarkGlb}`) : undefined;
    const muralFile = lmEntry?.muralWebp ? path.basename(lmEntry.muralWebp) : '—';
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
    const muralCell = lmEntry?.muralWebp ? `\`${muralFile}\`` : '—';
    const propCell = props.map(([slot, pId]) => `\`${slot}\`: \`${pId}\``).join('<br>');
    push(
      `| **${role}** (${modeTag}) | **${tsSpec.label}**<br>\`${id}\` | ${palette} | ${floorCell} | ${wallCell} | ${lmCell} | ${muralCell} | ${propCell} |`,
    );
  }
  push('');
}

// 5. GLB Catalogs
push(
  '## 5. 3D GLB Asset Catalogs',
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
  } else if (c.file === 'hero_k04_couture.glb') {
    push(
      `| \`${c.file}\` | \`unit_k04_hero\` | 1.73m | Couture-sci-fi Unit K-04 hero GLB (ceramic visor, carapace coat, alloy pauldron) | ${fmtKb(c.bytes)} |`,
    );
  } else {
    const roleNote =
      id === 'actor' ? 'Base humanoid rig backing Unit K-04 skeleton' : 'Base humanoid skeletal unit rig';
    push(
      `| \`${c.file}\` | \`${id}\` | ${spec ? `${spec.height.toFixed(2)}m` : '—'} | ${roleNote} | ${fmtKb(c.bytes)} |`,
    );
  }
}
push('');

// 5.2 Weapons
push(
  `### 5.2 Weapons (${weaponFiles.length} GLBs in \`public/assets/weapons/\`)`,
  '',
  '| File | Weapon Class | Display Label | Grip Offset `[x, y, z]` | Size |',
  '|---|---|---|---|---:|',
);
for (const w of weaponFiles) {
  const meta = weaponByFile.get(w.file);
  const grip = meta ? `[${meta.gripOffset.join(', ')}]` : '—';
  push(
    `| \`${w.file}\` | \`${meta?.weaponClass ?? '—'}\` | ${meta?.label ?? '—'} | \`${grip}\` | ${fmtKb(w.bytes)} |`,
  );
}
push('');

// 5.3 Bosses
push(
  `### 5.3 Installment Bosses (${bossFiles.length} GLBs in \`public/assets/bosses/\`)`,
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

// 5.4 Enemies
push(
  `### 5.4 Enemy Archetypes (${enemyFiles.length} GLBs in \`public/assets/enemies/\`)`,
  '',
  '| File | Role | Target Height | Assigned Tilesets & Roles | Size |',
  '|---|---|---:|---|---:|',
);
for (const e of enemyFiles) {
  const meta = enemyByFile.get(e.file);
  const used = [...(enemyUsage.get(e.file) ?? [])];
  push(
    `| \`${e.file}\` | \`${meta?.role ?? '—'}\` | ${meta ? `${meta.targetHeight.toFixed(2)}m` : '—'} | ${used.length > 0 ? `${used.length} bindings` : 'Reserve archetype'} | ${fmtKb(e.bytes)} |`,
  );
}
push('');

// 5.5 Landmarks
push(
  `### 5.5 Biome Landmarks (${landmarkFiles.length} GLBs in \`public/assets/landmarks/\`)`,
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

// 5.6 Props
push(
  `### 5.6 Environment & Sector Props (${propFiles.length} GLBs in \`public/assets/props/\`)`,
  '',
  '| File | Family | Tileset Slot Assignments | Size |',
  '|---|---|---|---:|',
);
for (const p of propFiles) {
  const family = p.file.startsWith('ph_') ? 'Poly Haven CC0' : 'Sci-Fi Custom';
  const used = [...(propUsage.get(p.file) ?? [])];
  const summary =
    used.length > 0
      ? `${used.length} tileset slots (${[...new Set(used.map((u) => u.split(':')[1]))].join(', ')})`
      : 'Standalone sci-fi kit prop';
  push(`| \`${p.file}\` | ${family} | ${summary} | ${fmtKb(p.bytes)} |`);
}
push('');

fs.writeFileSync(OUT_FILE, `${lines.join('\n')}\n`, 'utf8');
console.log(
  `Generated ${path.relative(ROOT, OUT_FILE)}: ${muralFiles.length} murals, ${textureSets.length} PBR sets, ${TILESET_IDS.length} tilesets, ${characterFiles.length} character GLBs, ${weaponFiles.length} weapons, ${bossFiles.length} bosses, ${enemyFiles.length} enemies, ${landmarkFiles.length} landmarks, ${propFiles.length} props.`,
);
