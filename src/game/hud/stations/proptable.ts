/** Prop Table: SCRAP, CALIBRATE, sockets, plus Outpost II Smelt-Reforge crafting & manual restock. */

import { isCalibratableItem, OUTPOST_RECIPE_CATALOG } from '../../../sim/economy';
import type { Item } from '../../../sim/items';
import { h } from '../dom';
import { isGem, itemActionButtons, ownedFrames } from '../itemActions';
import { calibrateOffer, offer, offerText, reforgeOffer } from '../prices';
import { returnsText } from '../returnsNote';
import { STR } from '../strings';
import { itemRow, offerButton, priceTags, refusalLine, type StationCtx, section } from './common';
import { buildOutpostBench } from './outpostBench';

function buildFoundryCraftSection(c: StationCtx): HTMLElement {
  const { s, ui, intents } = c;
  const o2 = s.outpost2;
  const standingTier = o2?.standingTier ?? 1;
  const standingPoints = o2?.standingPoints ?? 0;
  const maxCal = o2?.maxCalibrationPip ?? 5;
  const restockCycle = o2?.restockCycle ?? 0;

  const restockPrice = s.stock.restockPrice ?? 0;
  const restock = offer(s, { scrip: restockPrice }, restockPrice > 0 ? null : 'No restock here');
  const restockBtn = offerButton(
    c,
    'RESTOCK KIOSK',
    restock,
    () => intents.command({ type: 'outpost_restock', hubId: 'hub_foundry' }),
    {
      key: 'outpost2:restock',
      testid: 'outpost2-restock-btn',
      label: 'Restock kiosk',
    },
  );

  const summaryRow = h(
    'div',
    { class: 'row', 'data-testid': 'outpost2-craft-summary' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: `STANDING TIER ${standingTier} (${standingPoints} PTS)` }),
      h('span', {
        class: 'row-extra',
        text: `Calibration Cap +${maxCal} · Cycle #${restockCycle}`,
      }),
      refusalLine(restock, 'Restock: '),
    ),
    h('div', { class: 'row-actions' }, ...priceTags(restock.cost), restockBtn),
  );

  const press = offer(s, OUTPOST_RECIPE_CATALOG.foundry_scrip_to_tape.baseCost);
  const scripToTapeBtn = offerButton(
    c,
    'PRESS ALLOY',
    press,
    () =>
      intents.command({
        type: 'outpost_craft',
        hubId: 'hub_foundry',
        request: { recipeId: 'foundry_scrip_to_tape' },
      }),
    {
      key: 'outpost2:craft:scrip-to-tape',
      testid: 'outpost2-craft-scrip-to-tape',
    },
  );
  const pressRow = h(
    'div',
    { class: 'row' },
    h(
      'div',
      { class: 'row-main' },
      h('span', { class: 'row-name', text: 'Press Scrip into Alloy & Bolts' }),
      h('span', { class: 'row-extra', text: 'Converts 60 Scrip into +6 Alloy & Bolts.' }),
      refusalLine(press),
    ),
    h('div', { class: 'row-actions' }, ...priceTags(press.cost), scripToTapeBtn),
  );

  const craftRows = h('ul', { class: 'rows', 'data-testid': 'outpost2-craft-items' });
  for (const it of s.items) {
    if (it.locked) continue;
    const smeltBtn = ui.button(
      'SMELT',
      () =>
        intents.command({
          type: 'outpost_craft',
          hubId: 'hub_foundry',
          request: { recipeId: 'foundry_smelt_gear', itemId: it.id },
        }),
      {
        key: `outpost2:smelt:${it.id}`,
        testid: `outpost2-smelt-${it.id}`,
        label: `Smelt ${it.name}`,
      },
    );
    const buttons: HTMLElement[] = [smeltBtn];
    let note: string | undefined;
    if (isCalibratableItem(it)) {
      const reforge = reforgeOffer(s, it);
      note = `Reforge: ${offerText(reforge)} ${returnsText(it)}`;
      const reforgeBtn = offerButton(
        c,
        'REFORGE',
        reforge,
        () =>
          intents.command({
            type: 'outpost_craft',
            hubId: 'hub_foundry',
            request: { recipeId: 'foundry_smelt_reforge', itemId: it.id },
          }),
        {
          key: `outpost2:reforge:${it.id}`,
          testid: `outpost2-reforge-${it.id}`,
          label: `Smelt-Reforge ${it.name}`,
        },
      );
      buttons.push(reforgeBtn);
    }
    craftRows.append(itemRow(it, buttons, note));
  }

  const sec = section(STR.outpost2.sectionFoundryCraft, summaryRow, pressRow, craftRows);
  sec.setAttribute('data-testid', 'outpost2-foundry-craft');
  return sec;
}

export function buildPropTable(c: StationCtx): HTMLElement[] {
  const { s, ui, intents, local } = c;
  const bag = h('ul', { class: 'rows' });
  for (const it of s.items) {
    const btns = itemActionButtons({ ui, intents, s }, it, `p:${it.id}`).filter((b) =>
      /:(scrap|cal)$/.test(b.dataset.key ?? ''),
    );
    const note =
      ((s.training ?? 30) >= 23 || s.depth > 0) && !s.outpostServices && isCalibratableItem(it)
        ? `Calibrate: ${offerText(calibrateOffer(s, it))}`
        : undefined;
    bag.append(itemRow(it, btns, note));
  }
  if (s.depth === 0 && (s.training ?? 30) < 24) return [section(STR.proptable.bag, bag)];
  const frames = ownedFrames(s);
  const gems = s.items.filter(isGem);
  const pick = (
    title: string,
    list: Item[],
    selected: number | null,
    set: (id: number) => void,
    kind: string,
  ) => {
    const ul = h('ul', { class: 'rows', 'aria-label': title });
    for (const it of list) {
      const on = selected === it.id;
      const b = ui.button(on ? `✓ ${it.name}` : it.name, () => set(it.id), {
        key: `pick:${kind}:${it.id}`,
        cls: `btn-pick${on ? ' btn-on' : ''}`,
        label: `${kind} ${it.name}${on ? ', selected' : ''}`,
        sound: 'tab',
      });
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      ul.append(h('li', { class: 'row' }, b));
    }
    return ul;
  };
  const frameList = frames.length
    ? pick(
        STR.proptable.pickFrame,
        frames,
        local.frameId,
        (id) => {
          local.frameId = id;
          c.refresh();
        },
        'frame',
      )
    : h('p', { class: 'muted', text: STR.proptable.framesNone });
  const gemList = gems.length
    ? pick(
        STR.proptable.pickGem,
        gems,
        local.gemId,
        (id) => {
          local.gemId = id;
          c.refresh();
        },
        'gem',
      )
    : h('p', { class: 'muted', text: STR.proptable.gemsNone });
  const ready = local.frameId !== null && local.gemId !== null;
  const go = ui.button(
    STR.proptable.doSocket,
    () => {
      if (local.frameId === null || local.gemId === null) return;
      intents.command({ type: 'socket', frameId: local.frameId, gemId: local.gemId });
      local.gemId = null;
      c.refresh();
    },
    { key: 'socket:go', testid: 'socket-go', disabled: !ready },
  );
  const out: HTMLElement[] = [];
  if (s.depth === 1 || s.outpost2) {
    out.push(buildFoundryCraftSection(c));
  }
  out.push(...buildOutpostBench(c));
  out.push(section(STR.proptable.bag, bag));
  // The optics bench of Outpost III has its own rows for sockets.
  if (s.outpostServices?.hubId === 'hub_gallery') return out;
  out.push(
    section(
      STR.proptable.sockets,
      h('h4', { text: STR.proptable.pickFrame }),
      frameList,
      h('h4', { text: STR.proptable.pickGem }),
      gemList,
      go,
    ),
  );
  return out;
}
