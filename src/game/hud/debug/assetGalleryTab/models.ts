import { ANIMS, CHARACTERS } from '../../../../engine/assets/manifest';
import { REVIEW_MODELS } from '../../../view/actorReview/registry';
import { bossSpecForSector, bossSpecForTileset } from '../../../view/actors/bossModels';
import { TILESET_LANDMARKS } from '../../../view/level/murals';
import { propSpecsFor } from '../../../view/level/props/tilesetProps';
import { type SectorIndex, TILESET_IDS, TILESETS, type TilesetId } from '../../../view/level/tilesets';
import { h } from '../../dom';
import { chip } from '../ui';
import { type GalleryItem, hexCss } from './categories';
import { EXTRA_CHARACTERS, EXTRA_LANDMARKS, EXTRA_PROPS } from './extras';
export function appendModels(items: GalleryItem[]): void {
  // Reverse maps
  const landmarkTilesets = new Map<string, TilesetId[]>();
  for (const tid of TILESET_IDS) {
    const lm = TILESET_LANDMARKS[tid];
    if (lm?.landmarkGlb) {
      const file = lm.landmarkGlb.split('/').pop() ?? lm.landmarkGlb;
      const list = landmarkTilesets.get(file) ?? [];
      list.push(tid);
      landmarkTilesets.set(file, list);
    }
  }

  // 3. CHARACTERS
  const characterEntries: { filename: string; role: string; metaChip: string; detail: string }[] = [
    ...Object.entries(CHARACTERS).map(([id, spec]) => ({
      filename: spec.file.split('/').pop() ?? `${id}.glb`,
      role: id.toUpperCase(),
      metaChip: `${spec.height.toFixed(2)}m`,
      detail: `Base humanoid skeletal rig (${spec.anim} anim bank)`,
    })),
    ...Object.entries(ANIMS).map(([id, spec]) => ({
      filename: spec.file.split('/').pop() ?? `anim_${id}.glb`,
      role: 'ANIM BANK',
      metaChip: `${spec.clips.length} CLIPS`,
      detail: `Shared skeletal animation bank (${id})`,
    })),
    ...EXTRA_CHARACTERS.map((c) => ({
      filename: c.filename,
      role: c.role,
      metaChip: c.heightLabel,
      detail: c.note,
    })),
  ].sort((a, b) => a.filename.localeCompare(b.filename));

  for (const ch of characterEntries) {
    items.push({
      category: 'CHARACTERS',
      searchText: `${ch.filename} ${ch.role} ${ch.metaChip} ${ch.detail} character rig glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('CHAR GLB', 'type'),
            chip(ch.role, 'live'),
            chip(ch.metaChip, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: ch.filename }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/characters/${ch.filename}\n${ch.detail}`,
          }),
        ),
    });
  }

  // 4. ENEMIES
  for (const enemy of REVIEW_MODELS.filter((m) => m.body.type === 'kit')) {
    const filename = enemy.file.split('/').pop() ?? enemy.id;
    items.push({
      category: 'ENEMIES',
      searchText: `${enemy.id} ${filename} named enemy part kit glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip(enemy.body.type === 'kit' && enemy.body.compact ? 'ENEMY LOW' : 'ENEMY GLB', 'type'),
            chip(`${enemy.height.toFixed(2)}m`, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: filename }),
          h('div', { class: 'dbgx-ag-meta', text: `Part kit of a named enemy\nPath: /${enemy.file}` }),
        ),
    });
  }

  // 5. BOSSES
  const bossEntries = [
    ...([1, 2, 3, 4, 5] as SectorIndex[]).map((sector) => ({
      spec: bossSpecForSector(sector),
      stage: `Sector ${sector}`,
    })),
    { spec: bossSpecForTileset('wet_room_finale'), stage: 'Sector V Finale' },
  ];
  for (const { spec, stage } of bossEntries) {
    const file = spec.glbPath.split('/').pop() ?? spec.id;
    const accent = hexCss(spec.accentColor);
    const bar = h('div', { class: 'dbgx-ag-accent-bar' });
    bar.style.background = accent;
    items.push({
      category: 'BOSSES',
      searchText: `${file} ${spec.title} ${stage} ${accent} boss glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          bar.cloneNode(true),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('BOSS GLB', 'warn'),
            chip(`${spec.targetHeight.toFixed(2)}m`, 'muted-chip'),
            chip(accent, 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: `${spec.title} (${file})` }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Stage: ${stage}\nPath: /assets/bosses/${file}`,
          }),
        ),
    });
  }

  // 6. LANDMARKS
  const allLandmarks = new Set<string>([...landmarkTilesets.keys(), ...EXTRA_LANDMARKS]);
  for (const file of [...allLandmarks].sort((a, b) => a.localeCompare(b))) {
    const tids = landmarkTilesets.get(file) ?? [];
    const fallbackKind = file.startsWith('grit_')
      ? 'Grit architectural landmark'
      : 'Supplemental architectural landmark';
    items.push({
      category: 'LANDMARKS',
      searchText: `${file} ${tids.join(' ')} ${fallbackKind} landmark glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h(
            'div',
            { class: 'dbg-card-head' },
            chip('LANDMARK GLB', 'type'),
            chip(tids.length ? `${tids.length} TILESET(S)` : 'SUPPLEMENTAL', 'muted-chip'),
          ),
          h('div', { class: 'dbgx-ag-title', text: file }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/landmarks/${file}\n${tids.length ? `Assigned: ${tids.join(', ')}` : fallbackKind}`,
          }),
        ),
    });
  }

  // 7. PROPS
  const propSlots = new Map<string, Set<string>>();
  for (const tid of TILESET_IDS) {
    for (const [slot, propId] of propSpecsFor(TILESETS[tid])) {
      const file = `${propId}.glb`;
      const set = propSlots.get(file) ?? new Set<string>();
      set.add(slot);
      propSlots.set(file, set);
    }
  }
  const allProps = new Set<string>([...propSlots.keys(), ...EXTRA_PROPS]);
  for (const file of [...allProps].sort((a, b) => a.localeCompare(b))) {
    const slots = [...(propSlots.get(file) ?? [])];
    const family = file.startsWith('ph_') ? 'POLY HAVEN CC0' : 'GRIT INDUSTRIAL';
    const note = slots.length ? `Slots: ${slots.join(', ')}` : 'Outpost station console GLB';
    items.push({
      category: 'PROPS',
      searchText: `${file} ${family} ${note} prop glb`.toLowerCase(),
      render: () =>
        h(
          'div',
          { class: 'dbgx-ag-card' },
          h('div', { class: 'dbgx-ag-accent-bar' }),
          h('div', { class: 'dbg-card-head' }, chip('PROP GLB', 'type'), chip(family, 'muted-chip')),
          h('div', { class: 'dbgx-ag-title', text: file }),
          h('div', {
            class: 'dbgx-ag-meta',
            text: `Path: /assets/props/${file}\n${note}`,
          }),
        ),
    });
  }
}
