/** Station panel manager: one dialog that hosts the builder of the open station. */
import type { StationKind } from '../../../sim/level';
import { createDialog, keepFocus } from '../dialog';
import { clear, h, setHidden, setStyle, setText } from '../dom';
import { glyph, stationGlyph } from '../glyphs';
import { itemSig } from '../itemview';
import { beginChange } from '../menuMotion';
import type { HudIntents, HudState } from '../state';
import { STR, stationTitle } from '../strings';
import type { Ui } from '../ui';
import { createCalibrationResult } from './calibrationResult';
import { greetingFor, type StationCtx, type StationLocal } from './common';
import { buildDubbing } from './dubbing';
import { buildGate } from './gate';
import { buildMerchant } from './merchant';
import { outpostSignature } from './outpostShop';
import { partnerSignature } from './partnerPick';
import { buildPropTable } from './proptable';
import { trialSignature } from './provingTrial';
import { buildGaffer, buildSupervisor } from './stockvendor';
import { buildVending } from './vending';
import { vendorServices } from './vendorServices';
import { workshopSignature } from './workshop';
import './sidePanel.css';

const BUILDERS: Partial<Record<StationKind, (c: StationCtx) => HTMLElement[]>> = {
  merchant: buildMerchant,
  gaffer: buildGaffer,
  supervisor: buildSupervisor,
  vending: buildVending,
  proptable: buildPropTable,
  dubbing: buildDubbing,
  gate: buildGate,
};

const DEFAULT_TALK_STATIONS = new Set<StationKind>(['merchant', 'gaffer', 'supervisor']);
const ACT2_TALK_STATIONS = new Set<StationKind>([
  'merchant',
  'gaffer',
  'supervisor',
  'proptable',
  'dubbing',
  'gate',
]);

/** After a purchase or another choice only what differs moves. */
const CHANGES = { rows: 'data-item-id', chosen: '[aria-pressed="true"][data-key]' };

const refIds = new WeakMap<object, number>();
let nextRefId = 1;
function refId(obj: object | null | undefined): number {
  if (!obj) return 0;
  let id = refIds.get(obj);
  if (id === undefined) {
    id = nextRefId++;
    refIds.set(obj, id);
  }
  return id;
}

export interface StationPanelOptions {
  /** Optional callback invoked when the player clicks `[TALK]` in the station panel header. */
  readonly onTalk?: (station: StationKind) => void;
  /** Optional predicate controlling whether `[TALK]` is shown for a station (defaults to hub NPC operators). */
  readonly canTalk?: (station: StationKind, state: HudState) => boolean;
}

export function createStationPanel(
  ui: Ui,
  intents: HudIntents,
  opts?: StationPanelOptions | ((station: StationKind) => void),
) {
  const options: StationPanelOptions = typeof opts === 'function' ? { onTalk: opts } : (opts ?? {});
  const onTalk = options.onTalk;
  const dialog = createDialog({
    title: '',
    testid: 'station-panel',
    cls: 'dlg-station',
    labelId: 'dlg-station',
  });
  const greeting = h('p', { class: 'greeting', 'data-testid': 'station-greeting' });
  const closeBtn = ui.button(STR.actions.close, () => intents.openStation(null), {
    key: 'st:close',
    cls: 'btn-small',
    sound: 'close',
  });
  const talkBtn = onTalk
    ? ui.button(
        '[TALK]',
        () => {
          if (lastKind !== null) onTalk(lastKind);
        },
        {
          key: 'st:talk',
          testid: 'station-talk-btn',
          cls: 'btn-small',
          label: 'Talk',
          title: 'Revisit dialogue',
          sound: 'open',
        },
      )
    : null;
  if (talkBtn) {
    const headerActions = h('div', { class: 'dlg-header-actions' }, talkBtn, closeBtn);
    setStyle(headerActions, 'display', 'inline-flex');
    setStyle(headerActions, 'align-items', 'center');
    setStyle(headerActions, 'gap', 'var(--sp-sm)');
    dialog.header.append(headerActions);
  } else {
    dialog.header.append(closeBtn);
  }
  dialog.el.insertBefore(greeting, dialog.body);
  const calibrated = createCalibrationResult();
  dialog.el.insertBefore(calibrated.el, dialog.body);
  const services = vendorServices();
  const local: StationLocal = { frameId: null, gemId: null, dubId: null };
  let sig = '';
  let lastState: HudState | null = null;
  let lastKind: StationKind | null = null;
  let lastDepth = -1;

  function signature(s: HudState, kind: StationKind): string {
    const stock = (e: { item: { id: number }; price: number }[]) =>
      e.map((x) => `${x.item.id}:${x.price}`).join(',');
    const o2 = s.outpost2;
    const s2 = s.sector2;
    return [
      kind,
      s.depth,
      s.training,
      s.onboardingStage,
      greetingFor(s, kind),
      kind === 'dubbing' ? `${s.provingMode}.${trialSignature(s)}.${workshopSignature({ s, local })}` : '',
      s.currencies.scrip,
      s.currencies.tape,
      s.currencies.redactions,
      stock(s.stock.merchant),
      stock(s.stock.buyback ?? []),
      stock(s.stock.gaffer),
      stock(s.stock.supervisor),
      s.stock.gamblePrice,
      s.stock.stimPrice,
      `${s.stims}.${s.character?.level ?? 1}`,
      s.items.map(itemSig).join(','),
      Object.values(s.equipped)
        .map((i) => (i ? itemSig(i) : '-'))
        .join(','),
      `${s.telemetry.deaths}.${s.telemetry.fellFor}.${s.telemetry.sectorsCleared}`,
      `${local.frameId}.${local.gemId}.${local.dubId}`,
      o2
        ? `${o2.restockTier}.${o2.standingPoints}.${o2.repairCostScrip}.${o2.restockCycle}.${refId(o2.consumableInventory)}`
        : '',
      o2
        ? `${o2.zoneClearances.sodium_lightbox}.${o2.zoneClearances.ferrofluid_forge}.${o2.zoneClearances.amber_dew}.${o2.capstoneDefeated ? 1 : 0}`
        : '',
      s2 ? `${s2.heatShieldTier}.${s2.heatShieldCharge}` : '',
      refId(s.sector1Gate),
      refId(s.outpostGate),
      refId(s.replayBoard),
      kind === 'gate' ? partnerSignature(s) : '',
      outpostSignature(s.outpostServices, s.friction),
    ].join('|');
  }

  function rebuild(s: HudState, kind: StationKind): void {
    const restore = keepFocus(dialog.body);
    const moved = beginChange(dialog.body, CHANGES);
    clear(dialog.body);
    const build = BUILDERS[kind];
    if (build) {
      const ctx: StationCtx = {
        ui,
        intents,
        s,
        local,
        refresh: () => {
          sig = '';
          if (lastState) update(lastState);
        },
      };
      const sections = build(ctx);
      const vendor = kind === 'merchant' || kind === 'gaffer' || kind === 'supervisor';
      for (const n of vendor ? services.group(sections) : sections) dialog.body.append(n);
    }
    restore();
    moved();
  }

  function update(s: HudState): void {
    lastState = s;
    const kind = s.openStation;
    const show = kind !== null && kind !== 'exit' && BUILDERS[kind] !== undefined;
    if (!show || kind === null) {
      dialog.setOpen(false);
      lastKind = null;
      lastDepth = -1;
      sig = '';
      return;
    }
    if (kind !== lastKind || s.depth !== lastDepth) {
      if (kind !== lastKind) {
        local.frameId = local.gemId = local.dubId = null;
        local.replayZoneId = undefined;
        local.workshop = undefined;
      }
      calibrated.reset();
      services.reset();
      local.expandedStock = false;
      lastKind = kind;
      lastDepth = s.depth;
      clear(dialog.titleEl);
      dialog.titleEl.append(glyph(stationGlyph(kind)), h('span', { text: stationTitle(kind, s.depth) }));
      dialog.el.dataset.station = kind;
      dialog.el.dataset.hubDepth = String(s.depth);
      sig = '';
    }
    setText(
      greeting,
      s.training === 0 && kind === 'gate'
        ? 'Kroll · Go through the gate. I’ll stay on the radio.'
        : greetingFor(s, kind),
    );
    // The HUD also closes the dialog directly, so a result of the last visit goes when it opens again.
    if (!dialog.isOpen()) calibrated.reset();
    calibrated.update(s);
    if (talkBtn) {
      const defaultSet = s.depth === 1 ? ACT2_TALK_STATIONS : DEFAULT_TALK_STATIONS;
      const talkAllowed = options.canTalk ? options.canTalk(kind, s) : defaultSet.has(kind);
      setHidden(talkBtn, !talkAllowed);
    }
    const next = signature(s, kind);
    if (next !== sig) {
      sig = next;
      rebuild(s, kind);
    }
    dialog.setOpen(true);
  }

  return { dialog, update, isOpen: () => dialog.isOpen() };
}
