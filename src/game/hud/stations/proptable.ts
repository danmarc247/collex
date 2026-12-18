/** Prop Table: SCRAP and CALIBRATE bag items; STRIP PAINT; RE-SOCKET; socket a lens or cue into a Rig Frame. */

import { resocketCost } from '../../../sim/economy';
import type { Item } from '../../../sim/items/types';
import { h } from '../dom';
import { isGem, itemActionButtons, ownedFrames } from '../itemActions';
import { STR } from '../strings';
import { itemRow, type StationCtx, section } from './common';

export function buildPropTable(c: StationCtx): HTMLElement[] {
  const { s, ui, intents, local } = c;
  const bag = h('ul', { class: 'rows' });
  for (const it of s.items) {
    const btns = itemActionButtons({ ui, intents, s }, it, `p:${it.id}`).filter((b) =>
      /:(scrap|cal)$/.test(b.dataset.key ?? ''),
    );
    bag.append(itemRow(it, btns));
  }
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
  const frame = frames.find((f) => f.id === local.frameId) ?? null;
  const hasGems = !!frame?.sockets && (!!frame.sockets.lens || !!frame.sockets.cue);
  const reCost = frame ? resocketCost(frame) : 0;
  const reGo = ui.button(
    STR.proptable.reSocket(reCost),
    () => {
      if (frame) intents.command({ type: 'resocket', frameId: frame.id });
    },
    { key: 'resocket:go', testid: 'resocket-go', disabled: !hasGems || s.currencies.tape < reCost },
  );
  const strip = ui.button(STR.proptable.stripPaint, () => intents.command({ type: 'stripPaint' }), {
    key: 'strippaint:go',
    testid: 'strippaint-go',
    disabled: s.currencies.tape < 4,
  });
  return [
    section(STR.proptable.bag, bag),
    section(
      STR.proptable.sockets,
      h('h4', { text: STR.proptable.pickFrame }),
      frameList,
      h('h4', { text: STR.proptable.pickGem }),
      gemList,
      go,
    ),
    section(
      STR.proptable.services,
      strip,
      h('p', { class: 'muted', text: STR.proptable.stripPaintNote }),
      reGo,
      h('p', { class: 'muted', text: STR.proptable.reSocketNote }),
    ),
  ];
}
