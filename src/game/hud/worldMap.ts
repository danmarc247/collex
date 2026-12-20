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

export interface WorldMapCampaignState {
  readonly clearedZones?: readonly string[];
  readonly outpost2Authorized?: boolean;
}

export interface WorldMapOptions extends WorldMapCampaignState {
  readonly devOverride?: boolean;
}

export const hexCss = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function isDevOverrideActive(search?: string, explicitOverride?: boolean): boolean {
  if (explicitOverride) return true;
  const query = search ?? (typeof window !== 'undefined' && window.location ? window.location.search : '');
  return new URLSearchParams(query).get('dev') === '1';
}

export function isHubUnlocked(
  installment: number,
  campaign?: WorldMapCampaignState,
  devOverride?: boolean,
): boolean {
  if (devOverride) return true;
  if (installment === 1) return true;
  if (installment === 2) return Boolean(campaign?.outpost2Authorized);
  return false;
}

export function isZoneUnlocked(
  installment: number,
  zoneIdx: number,
  allZones: readonly TilesetId[],
  campaign?: WorldMapCampaignState,
  devOverride?: boolean,
): boolean {
  if (devOverride) return true;
  if (installment !== 1 && installment !== 2) return false;
  if (installment === 2 && !campaign?.outpost2Authorized) return false;
  if (zoneIdx <= 0) return true;
  const prevZone = allZones[zoneIdx - 1];
  if (!prevZone) return false;
  const clearedSet = new Set(campaign?.clearedZones ?? []);
  return clearedSet.has(prevZone);
}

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

export function createWorldMap(intents?: HudIntents, options?: WorldMapOptions) {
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
  let campaignState: WorldMapCampaignState = {
    clearedZones: options?.clearedZones,
    outpost2Authorized: options?.outpost2Authorized,
  };

  function render(): void {
    const activeScene = lastState?.scene ?? 'hub';
    const search = typeof window !== 'undefined' && window.location ? window.location.search : '';
    const params = new URLSearchParams(search);
    const forced = params.get('tileset');
    const devUnlocked = isDevOverrideActive(search, options?.devOverride);
    const cols: HTMLElement[] = [];

    for (const inst of INSTALLMENTS) {
      const hubTs = TILESETS[inst.hub];
      const sceneForInst = sceneForInstallment(inst.installment);
      const instLore = sectorDispatch(inst.installment, 0);
      const nodes: HTMLElement[] = [];

      // Outpost Hub node
      const hubUnlocked = isHubUnlocked(inst.installment, campaignState, devUnlocked);
      const hubLocked = !hubUnlocked;
      const hubActive =
        hubUnlocked && (forced === inst.hub || (!forced && activeScene === 'hub' && inst.installment === 1));
      const hubBtn = h(
        'button',
        {
          type: 'button',
          class: `wm-node wm-node-hub ${hubActive ? 'is-active' : ''} ${hubLocked ? 'is-locked' : ''}`.trim(),
          title: sectorDispatch(inst.installment, 1),
          disabled: hubLocked,
          'aria-disabled': hubLocked ? 'true' : null,
          'data-locked': hubLocked ? 'true' : 'false',
          'data-tileset': inst.hub,
        },
        h(
          'div',
          { class: 'wm-node-top' },
          h('span', { class: 'mono', text: '◇ HUB' }),
          h('strong', { text: hubTs.label }),
          hubLocked ? h('span', { class: 'wm-tag wm-tag-locked mono', text: '[LOCKED]' }) : null,
        ),
        h('div', { class: 'wm-node-sub mono muted', text: `OUTPOST · ${inst.hub}` }),
      );
      hubBtn.style.borderLeftColor = hexCss(hubTs.primaryAccent);
      if (hubLocked) {
        hubBtn.style.opacity = '0.52';
        hubBtn.style.cursor = 'not-allowed';
      }
      hubBtn.addEventListener('click', () => {
        if (hubLocked) {
          intents?.uiSound('deny');
          return;
        }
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
        const zoneUnlocked = isZoneUnlocked(inst.installment, zoneIdx, allZones, campaignState, devUnlocked);
        const zoneLocked = !zoneUnlocked;
        const isActive = zoneUnlocked && forced === zid;
        const swatch = h('span', { class: 'wm-swatch' });
        swatch.style.background = hexCss(ts.primaryAccent);

        const node = h(
          'button',
          {
            type: 'button',
            class:
              `wm-node ${isFinale ? 'wm-node-finale' : ''} ${isActive ? 'is-active' : ''} ${zoneLocked ? 'is-locked' : ''}`.trim(),
            title: sectorDispatch(inst.installment, zoneIdx + 2),
            disabled: zoneLocked,
            'aria-disabled': zoneLocked ? 'true' : null,
            'data-locked': zoneLocked ? 'true' : 'false',
            'data-tileset': zid,
          },
          h(
            'div',
            { class: 'wm-node-top' },
            swatch,
            h('strong', { text: ts.label }),
            h('span', {
              class: `wm-tag mono ${zoneLocked ? 'wm-tag-locked' : ''}`.trim(),
              text: zoneLocked ? '[LOCKED]' : formatZoneTag(isFinale, ts.whiteMode),
            }),
          ),
          h('div', {
            class: 'wm-node-sub mono muted',
            text: eco ? `◆ ${eco.boss.name} · ${ts.floorMode}` : ts.floorMode,
          }),
        );
        node.style.borderLeftColor = hexCss(ts.primaryAccent);
        if (zoneLocked) {
          node.style.opacity = '0.52';
          node.style.cursor = 'not-allowed';
        }
        node.addEventListener('click', () => {
          if (zoneLocked) {
            intents?.uiSound('deny');
            return;
          }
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

  function setCampaignState(next: WorldMapCampaignState): void {
    campaignState = {
      clearedZones: next.clearedZones,
      outpost2Authorized: next.outpost2Authorized,
    };
    if (open) render();
  }

  return {
    dialog,
    isOpen: () => open,
    setOpen,
    setCampaignState,
    toggle: () => setOpen(!open),
    update(s: HudState, campaign?: WorldMapCampaignState) {
      lastState = s;
      const candidate = campaign ?? (s as HudState & WorldMapCampaignState);
      if (candidate.clearedZones !== undefined || candidate.outpost2Authorized !== undefined) {
        campaignState = {
          clearedZones: candidate.clearedZones ?? campaignState.clearedZones,
          outpost2Authorized: candidate.outpost2Authorized ?? campaignState.outpost2Authorized,
        };
        if (open) render();
      }
    },
  };
}
