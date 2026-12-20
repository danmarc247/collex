/**
 * World Sector Atlas (`[N]` key or the `[ATLAS N]` button in the Local Map `[M]` header).
 *
 * Completes the Collex navigation triad:
 *  1. Circular Tactical Radar Mini-Map (always-on HUD, top-right)
 *  2. Local Fog-of-War Hex Map (`[M]` key — 480x480 tactical sector overlay)
 *  3. World Sector Atlas (`[N]` key — all 5 Installments, 16 interconnected Zones,
 *     Outpost hubs, active location beacon, palette swatches, and 1-click sector deployment).
 */
import { TILESET_ECOLOGIES } from '../../sim/enemies/ecology';
import { generateSectorLore } from '../../sim/lore/traceryLore';
import { INSTALLMENTS, TILESETS, type TilesetId } from '../view/level/tilesets';
import { createDialog } from './dialog';
import { h } from './dom';
import type { HudIntents, HudState } from './state';

export const hexCss = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function sectorDispatch(installment: number, idx = 0): string {
  return generateSectorLore(installment * 31 + idx, idx);
}

export function buildDeployUrl(search: string, scene: string, tileset: TilesetId): string {
  const params = new URLSearchParams(search);
  params.set('scene', scene);
  params.set('tileset', tileset);
  return `?${params.toString()}`;
}

export function sceneForInstallment(installment: number): 'tenement' | 'foundry' | 'stacks' {
  return installment === 1 ? 'tenement' : installment === 2 ? 'foundry' : 'stacks';
}

export function formatZoneTag(isFinale: boolean, whiteMode: boolean): 'FINALE' | 'HIGH-KEY' | 'NOIR' {
  return isFinale ? 'FINALE' : whiteMode ? 'HIGH-KEY' : 'NOIR';
}

function deployZone(scene: string, tileset: TilesetId): void {
  window.location.search = buildDeployUrl(window.location.search, scene, tileset);
}

export function createWorldMap(intents?: HudIntents) {
  const dialog = createDialog({
    title: 'THE LEGEND TO COME // SECTOR OVERVIEW [N]',
    testid: 'world-map',
    cls: 'dlg-world-map',
    labelId: 'dlg-world-map-title',
  });

  const closeBtn = h('button', { type: 'button', class: 'btn', text: 'CLOSE [N / ESC]' });
  closeBtn.addEventListener('click', () => setOpen(false));
  dialog.header.append(closeBtn);

  const legend = h(
    'div',
    { class: 'wm-legend mono small' },
    h('span', { class: 'wm-pill wm-pill-live', text: '● ACTIVE SECTOR' }),
    h('span', { class: 'wm-pill', text: '◇ OUTPOST HUB' }),
    h('span', { class: 'wm-pill', text: '■ COMBAT ZONE' }),
    h('span', { class: 'wm-pill wm-pill-boss', text: '◆ SECTOR BOSS' }),
    h('span', { class: 'muted', text: 'MAP TRIAD: RADAR (HUD) · LOCAL MAP [M] · WORLD ATLAS [N]' }),
  );

  const grid = h('div', { class: 'wm-grid' });
  dialog.body.append(legend, grid);
  dialog.setOpen(false);

  let open = false;
  let lastState: HudState | null = null;

  function render(): void {
    const activeScene = lastState?.scene ?? 'hub';
    const forced =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tileset') : null;
    const cols: HTMLElement[] = [];

    for (const inst of INSTALLMENTS) {
      const hubTs = TILESETS[inst.hub];
      const sceneForInst = sceneForInstallment(inst.installment);
      const instLore = sectorDispatch(inst.installment, 0);
      const nodes: HTMLElement[] = [];

      // Outpost Hub node
      const hubActive = forced === inst.hub || (!forced && activeScene === 'hub' && inst.installment === 1);
      const hubBtn = h(
        'button',
        {
          type: 'button',
          class: `wm-node wm-node-hub ${hubActive ? 'is-active' : ''}`.trim(),
          title: sectorDispatch(inst.installment, 1),
        },
        h(
          'div',
          { class: 'wm-node-top' },
          h('span', { class: 'mono', text: '◇ HUB' }),
          h('strong', { text: hubTs.label }),
        ),
        h('div', { class: 'wm-node-sub mono muted', text: `OUTPOST · ${inst.hub}` }),
      );
      hubBtn.style.borderLeftColor = hexCss(hubTs.primaryAccent);
      hubBtn.addEventListener('click', () => {
        intents?.uiSound('click');
        deployZone('hub', inst.hub);
      });
      nodes.push(hubBtn);

      // Zones + Finale
      const allZones = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
      for (const [zoneIdx, zid] of allZones.entries()) {
        const ts = TILESETS[zid];
        const eco = TILESET_ECOLOGIES[zid];
        const isFinale = zid === inst.finale;
        const isActive = forced === zid;
        const swatch = h('span', { class: 'wm-swatch' });
        swatch.style.background = hexCss(ts.primaryAccent);

        const node = h(
          'button',
          {
            type: 'button',
            class: `wm-node ${isFinale ? 'wm-node-finale' : ''} ${isActive ? 'is-active' : ''}`.trim(),
            title: sectorDispatch(inst.installment, zoneIdx + 2),
          },
          h(
            'div',
            { class: 'wm-node-top' },
            swatch,
            h('strong', { text: ts.label }),
            h('span', {
              class: 'wm-tag mono',
              text: formatZoneTag(isFinale, ts.whiteMode),
            }),
          ),
          h('div', {
            class: 'wm-node-sub mono muted',
            text: eco ? `◆ ${eco.boss.name} · ${ts.floorMode}` : ts.floorMode,
          }),
        );
        node.style.borderLeftColor = hexCss(ts.primaryAccent);
        node.addEventListener('click', () => {
          intents?.uiSound('click');
          deployZone(sceneForInst, zid);
        });
        nodes.push(node);
      }

      const loreEl = h('div', {
        class: 'wm-lore mono muted',
        title: instLore,
        text: instLore,
      });
      loreEl.style.fontSize = '9.5px';
      loreEl.style.lineHeight = '1.25';
      loreEl.style.opacity = '0.74';
      loreEl.style.whiteSpace = 'nowrap';
      loreEl.style.overflow = 'hidden';
      loreEl.style.textOverflow = 'ellipsis';

      const instHeader = h(
        'header',
        { class: 'wm-inst-head', title: instLore },
        h('h4', { class: 'wm-inst-title mono', text: inst.name }),
        loreEl,
      );
      instHeader.style.display = 'flex';
      instHeader.style.flexDirection = 'column';
      instHeader.style.gap = '4px';
      instHeader.style.minWidth = '0';

      const section = h(
        'section',
        { class: 'wm-installment' },
        instHeader,
        h('div', { class: 'wm-chain' }, ...nodes),
      );
      section.style.minWidth = '0';
      cols.push(section);
    }
    grid.replaceChildren(...cols);
  }

  function setOpen(next: boolean): void {
    open = next;
    dialog.setOpen(next);
    if (next) render();
  }

  return {
    dialog,
    isOpen: () => open,
    setOpen,
    toggle: () => setOpen(!open),
    update(s: HudState) {
      lastState = s;
    },
  };
}
