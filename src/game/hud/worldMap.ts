import { keyHints, withKey } from './keyHints';
/**
 * World Sector Atlas (`[N]` key or the `[ATLAS N]` button in the Local Map `[M]` header).
 *
 * Completes the Collex navigation triad:
 *  1. Circular Tactical Radar Mini-Map (always-on HUD, top-right)
 *  2. Local Fog-of-War Hex Map (`[M]` key — 480x480 tactical sector overlay)
 *  3. World Sector Atlas (`[N]` key — all 5 Sectors, 16 interconnected Zones,
 *     Outpost hubs, active location beacon, palette swatches, and 1-click sector deployment).
 */
import './worldMap.css';
import { SECTORS, TILESET_META, type TilesetId } from '../../shared/tilesets';
import { TILESET_ECOLOGIES } from '../../sim/enemies';
import { generateSectorLore } from '../../sim/lore/traceryLore';
import type { Command } from '../../sim/world/actions';
import { atlasRelics } from './atlasRelics';
import { createDialog, keepFocus } from './dialog';
import { h, setText } from './dom';
import { scrollByKeys } from './menus/keyboard';
import { createMapKey } from './minimap/mapKey';
import type { HudIntents, HudState } from './state';
import { refuse } from './ui';

export interface WorldMapOptions {
  readonly devOverride?: boolean;
}

export const hexCss = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function isDevOverrideActive(search?: string, explicitOverride?: boolean): boolean {
  if (explicitOverride) return true;
  const query = search ?? (typeof window !== 'undefined' && window.location ? window.location.search : '');
  return new URLSearchParams(query).get('dev') === '1';
}

export function sectorDispatch(sector: number, idx = 0): string {
  return generateSectorLore(sector * 31 + idx, idx);
}

export function buildDeployUrl(search: string, scene: string, tileset: TilesetId): string {
  const params = new URLSearchParams(search);
  params.set('scene', scene);
  params.set('tileset', tileset);
  return `?${params.toString()}`;
}

export function sceneForSector(sector: number): 'tenement' | 'foundry' {
  return sector === 1 ? 'tenement' : 'foundry';
}

export function formatZoneTag(isFinale: boolean, whiteMode: boolean): 'FINALE' | 'HIGH-KEY' | 'NOIR' {
  return isFinale ? 'FINALE' : whiteMode ? 'HIGH-KEY' : 'NOIR';
}

/** Development only (`?dev=1`): loads any tileset, also of sectors the game cannot travel to yet. */
function forceTileset(scene: string, tileset: TilesetId): void {
  window.location.search = buildDeployUrl(window.location.search, scene, tileset);
}

const OUTPOST_NAMES = ['Outpost-04', 'Outpost II', 'Outpost III', 'Outpost IV', 'Outpost V'] as const;

/** What the atlas may do with a node: the same rules as the gate of the outpost the player stands in. */
export interface AtlasNodeAccess {
  readonly locked: boolean;
  /** Command that travels there; null when the node is locked or cannot be reached from here. */
  readonly command: Command | null;
  /** Why an open node cannot be used from here. */
  readonly note: string | null;
}

type AtlasPlace = Pick<HudState, 'scene' | 'depth' | 'campaign' | 'outpostGate' | 'replayBoard'>;

const LOCKED: AtlasNodeAccess = { locked: true, command: null, note: null };
const HERE: AtlasNodeAccess = { locked: false, command: null, note: 'You are here' };

const TRAVEL_HUBS = [
  'projection_sanctuary',
  'hub_foundry',
  'hub_gallery',
  'hub_bleach',
  'hub_collapse',
] as const;
const SECTOR1_ZONES = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
const SECTOR2_ZONES = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const;

export function atlasHubAccess(hub: TilesetId, place: AtlasPlace): AtlasNodeAccess {
  const hubId = TRAVEL_HUBS.find((id) => id === hub);
  if (!hubId) return LOCKED;
  const depth = TRAVEL_HUBS.indexOf(hubId);
  const inHub = place.scene === 'hub';
  if (inHub && place.depth === depth) return HERE;
  if (depth === 1 && !place.campaign?.outpost2Open) return LOCKED;
  if (depth === 2 && !place.campaign?.outpost3Open) return LOCKED;
  if (depth === 3 && !place.campaign?.outpost4Open) return LOCKED;
  if (depth === 4 && !place.campaign?.outpost5Open) return LOCKED;
  if (!inHub) return { locked: false, command: null, note: 'Travel from an outpost' };
  return { locked: false, command: { type: 'travel_hub', hubId }, note: null };
}

export function atlasZoneAccess(zone: TilesetId, place: AtlasPlace): AtlasNodeAccess {
  if (place.campaign?.currentZone === zone) return HERE;
  const group = SECTORS.find((g) => g.finale === zone || g.zones.some((id) => id === zone));
  if (!group) return LOCKED;
  const depth = group.sector - 1;
  const gate = place.outpostGate?.depth === depth ? place.outpostGate : null;
  const finale = group.finale === zone;
  const unlocked = finale
    ? gate?.finale?.missing.length === 0
    : (gate?.zones.find((z) => z.id === zone)?.unlocked ?? place.campaign?.openZones.includes(zone));
  if (!unlocked && !place.campaign?.freeRoam) return LOCKED;
  // Once the campaign is cleared every gate leads to every Zone.
  if (place.scene === 'hub' && place.replayBoard?.zones.some((z) => z.id === zone))
    return { locked: false, command: { type: 'deploy_zone', zoneId: zone }, note: null };
  if (place.scene !== 'hub' || place.depth !== depth)
    return { locked: false, command: null, note: `Deploy at ${OUTPOST_NAMES[depth]}` };
  if (finale) {
    if (!gate?.finale || gate.finale.missing.length) return LOCKED;
    return { locked: false, command: { type: 'deploy_finale', ...gate.finale.story }, note: null };
  }
  const zone1 = SECTOR1_ZONES.find((id) => id === zone);
  const zone2 = SECTOR2_ZONES.find((id) => id === zone);
  const command: Command = zone1
    ? { type: 'deploy_sector1_zone', zoneId: zone1 }
    : zone2
      ? { type: 'deploy_sector2_zone', zoneId: zone2 }
      : { type: 'deploy_zone', zoneId: zone };
  return { locked: false, command, note: null };
}

/** Second line of a node: why an open node cannot be used from here, else `text`; none when both are empty. */
function nodeSub(text: string | null, access: AtlasNodeAccess, dev: boolean): HTMLElement | null {
  const line = (dev ? null : access.note) ?? text;
  return line ? h('div', { class: 'wm-node-sub mono muted', text: line }) : null;
}

export function createWorldMap(intents?: HudIntents, options?: WorldMapOptions) {
  const title = 'THE LEGEND TO COME // SECTOR OVERVIEW';
  const modes = h('span', { class: 'muted' });
  const dialog = createDialog({
    title,
    testid: 'world-map',
    cls: 'dlg-world-map',
    labelId: 'dlg-world-map-title',
  });

  const closeBtn = h('button', { type: 'button', class: 'btn btn-small', text: 'CLOSE [ESC]' });
  closeBtn.addEventListener('click', () => setOpen(false));
  dialog.header.append(closeBtn);

  const key = createMapKey();
  const legend = h(
    'div',
    { class: 'wm-legend mono small' },
    key.el,
    h('span', { class: 'wm-pill wm-pill-live', text: '● ACTIVE SECTOR' }),
    h('span', { class: 'wm-pill', text: '◇ OUTPOST HUB' }),
    h('span', { class: 'wm-pill', text: '■ COMBAT ZONE' }),
    h('span', { class: 'wm-pill wm-pill-boss', text: '◆ SECTOR BOSS' }),
    modes,
  );

  const grid = h('div', { class: 'wm-grid' });
  scrollByKeys(grid, 'Sector overview');
  dialog.body.append(legend, grid);
  dialog.setOpen(false);

  let open = false;
  let lastState: HudState | null = null;

  function render(): void {
    key.update(lastState?.depth ?? 0);
    const activeScene = lastState?.scene ?? 'hub';
    const search = typeof window !== 'undefined' && window.location ? window.location.search : '';
    const params = new URLSearchParams(search);
    const forced = params.get('tileset');
    const devUnlocked = isDevOverrideActive(search, options?.devOverride);
    const cols: HTMLElement[] = [];
    const place: AtlasPlace = {
      scene: activeScene,
      depth: lastState?.depth ?? 0,
      campaign: lastState?.campaign,
      outpostGate: lastState?.outpostGate,
      replayBoard: lastState?.replayBoard,
    };
    const travel = (from: HTMLElement, access: AtlasNodeAccess, scene: string, tileset: TilesetId): void => {
      if (devUnlocked) {
        intents?.uiSound('click');
        forceTileset(scene, tileset);
      } else if (access.command) {
        intents?.uiSound('click');
        intents?.command(access.command);
        setOpen(false);
      } else refuse(from, intents?.uiSound);
    };

    for (const group of SECTORS) {
      const hubTs = TILESET_META[group.hub];
      const sceneForGroup = sceneForSector(group.sector);
      const sectorLore = sectorDispatch(group.sector, 0);
      const nodes: HTMLElement[] = [];

      // Outpost Hub node
      const hubAccess = atlasHubAccess(group.hub, place);
      const hubLocked = hubAccess.locked && !devUnlocked;
      const hubUnlocked = !hubLocked;
      const hubIdle = !devUnlocked && hubAccess.command === null;
      const hubActive =
        hubUnlocked &&
        (forced === group.hub || (!forced && activeScene === 'hub' && group.sector - 1 === place.depth));
      const hubBtn = h(
        'button',
        {
          type: 'button',
          class: `wm-node wm-node-hub ${hubActive ? 'is-active' : ''} ${hubLocked ? 'is-locked' : ''}`.trim(),
          title: sectorDispatch(group.sector, 1),
          disabled: hubIdle,
          'aria-disabled': hubIdle ? 'true' : null,
          'data-locked': hubLocked ? 'true' : 'false',
          'data-tileset': group.hub,
          'data-key': group.hub,
        },
        h(
          'div',
          { class: 'wm-node-top' },
          h('span', { class: 'mono', text: '◇ HUB' }),
          h('strong', { text: hubTs.label }),
          hubLocked ? h('span', { class: 'wm-tag wm-tag-locked mono', text: '[LOCKED]' }) : null,
        ),
        nodeSub(null, hubAccess, devUnlocked),
      );
      hubBtn.style.borderLeftColor = hexCss(hubTs.primaryAccent);
      if (hubLocked) {
        hubBtn.style.opacity = '0.52';
        hubBtn.style.cursor = 'not-allowed';
      }
      hubBtn.addEventListener('click', () => travel(hubBtn, hubAccess, 'hub', group.hub));
      nodes.push(hubBtn);

      // Zones + Finale
      const allZones = [...group.zones, ...(group.finale ? [group.finale] : [])];
      for (const [zoneIdx, zid] of allZones.entries()) {
        const ts = TILESET_META[zid];
        const eco = TILESET_ECOLOGIES[zid];
        const isFinale = zid === group.finale;
        const access = atlasZoneAccess(zid, place);
        const zoneLocked = access.locked && !devUnlocked;
        const zoneUnlocked = !zoneLocked;
        const zoneIdle = !devUnlocked && access.command === null;
        const isActive = zoneUnlocked && (forced ?? place.campaign?.currentZone) === zid;
        const swatch = h('span', { class: 'wm-swatch' });
        swatch.style.background = hexCss(ts.primaryAccent);

        const node = h(
          'button',
          {
            type: 'button',
            class:
              `wm-node ${isFinale ? 'wm-node-finale' : ''} ${isActive ? 'is-active' : ''} ${zoneLocked ? 'is-locked' : ''}`.trim(),
            title: sectorDispatch(group.sector, zoneIdx + 2),
            disabled: zoneIdle,
            'aria-disabled': zoneIdle ? 'true' : null,
            'data-locked': zoneLocked ? 'true' : 'false',
            'data-tileset': zid,
            'data-key': zid,
          },
          h(
            'div',
            { class: 'wm-node-top' },
            swatch,
            h('strong', { text: ts.label }),
            h(
              'span',
              { class: 'wm-zone-tags mono' },
              h('span', { class: 'wm-tag', text: formatZoneTag(isFinale, ts.whiteMode) }),
              zoneLocked ? h('span', { class: 'wm-tag-locked', text: '[LOCKED]' }) : null,
            ),
          ),
          nodeSub(eco ? `◆ ${eco.boss.name}` : null, access, devUnlocked),
        );
        node.style.borderLeftColor = hexCss(ts.primaryAccent);
        if (zoneLocked) {
          node.style.opacity = '0.52';
          node.style.cursor = 'not-allowed';
        }
        node.addEventListener('click', () => travel(node, access, sceneForGroup, zid));
        nodes.push(node);
        const relics = atlasRelics(
          zid,
          lastState?.campaign?.signatures?.[zid],
          lastState?.character?.level ?? 1,
        );
        if (relics) {
          node.setAttribute('aria-describedby', relics.id);
          nodes.push(relics);
        }
      }

      const loreEl = h('div', {
        class: 'wm-lore mono muted',
        title: sectorLore,
        text: sectorLore,
      });
      loreEl.style.fontSize = '12px';
      loreEl.style.lineHeight = '1.25';
      loreEl.style.whiteSpace = 'nowrap';
      loreEl.style.overflow = 'hidden';
      loreEl.style.textOverflow = 'ellipsis';

      const sectorHeader = h(
        'header',
        { class: 'wm-sector-head', title: sectorLore },
        h('h4', { class: 'wm-sector-title mono', text: group.name }),
        loreEl,
      );
      sectorHeader.style.display = 'flex';
      sectorHeader.style.flexDirection = 'column';
      sectorHeader.style.gap = '4px';
      sectorHeader.style.minWidth = '0';

      const section = h(
        'section',
        { class: 'wm-sector' },
        sectorHeader,
        h('div', { class: 'wm-chain' }, ...nodes),
      );
      section.style.minWidth = '0';
      cols.push(section);
    }
    const restore = keepFocus(grid);
    grid.replaceChildren(...cols);
    restore();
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
      const keys = keyHints(s.settings);
      const atlas = keys.of('worldMap');
      setText(dialog.titleEl, withKey(title, atlas));
      setText(closeBtn, withKey('CLOSE', atlas ? `${atlas} / ESC` : 'ESC'));
      setText(
        modes,
        `MAP TRIAD: RADAR (HUD) · ${withKey('LOCAL MAP', keys.of('localMap'))} · ${withKey('WORLD ATLAS', atlas)}`,
      );
      const changed =
        !lastState ||
        lastState.scene !== s.scene ||
        lastState.depth !== s.depth ||
        lastState.character?.level !== s.character?.level ||
        lastState.campaign !== s.campaign ||
        lastState.outpostGate !== s.outpostGate ||
        lastState.replayBoard !== s.replayBoard;
      lastState = s;
      if (changed && open) render();
    },
  };
}
