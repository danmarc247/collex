/** Drawer below the paperdoll: put gems into the Lens and Cue socket of a frame, or take them out. */

import { ITEM_SLOTS, type Item } from '../../../sim/items';
import { EFFECT_TEXT } from '../../../sim/items/flavor';
import { clear, h, setHidden } from '../dom';
import { isGem } from '../itemActions';
import { itemSig } from '../itemview';
import type { HudIntents, HudState } from '../state';
import { fmtDelta, STAT_LABELS } from '../strings';
import type { Ui } from '../ui';

function findSocketedFrame(s: HudState, frameId: number | null): Item | null {
  if (frameId === null) return null;
  for (const slot of ITEM_SLOTS) {
    const eq = s.equipped[slot];
    if (eq && eq.id === frameId && eq.sockets) return eq;
  }
  const bagFrame = s.items.find((it) => it.id === frameId && it.sockets);
  return bagFrame ?? null;
}

export type SocketDrawer = ReturnType<typeof createSocketDrawer>;

export function createSocketDrawer(ui: Ui, intents: HudIntents, getState: () => HudState | null) {
  const socketDrawer = h('div', {
    class: 'ucs-socket-drawer',
    'data-testid': 'augmentation-socket-drawer',
    role: 'region',
    'aria-label': 'Augmentation Socket Drawer',
    hidden: true,
  });
  let selectedSocketFrameId: number | null = null;
  let socketDrawerSig = '';

  function renderSocketDrawer(): void {
    const s = getState();
    if (!s) return;
    const frame = findSocketedFrame(s, selectedSocketFrameId);
    const bagGems = s.items.filter((it) => isGem(it));
    const key = frame ? `${itemSig(frame)}|${bagGems.map((g) => itemSig(g)).join(',')}` : 'closed';
    if (key === socketDrawerSig) return;
    socketDrawerSig = key;

    clear(socketDrawer);
    if (!frame?.sockets) {
      setHidden(socketDrawer, true);
      return;
    }

    setHidden(socketDrawer, false);
    const closeDrawerBtn = ui.button(
      'CLOSE',
      () => {
        selectedSocketFrameId = null;
        renderSocketDrawer();
      },
      { key: 'socket-drawer:close', testid: 'socket-drawer-close', cls: 'btn-small', sound: 'close' },
    );

    socketDrawer.append(
      h(
        'div',
        { class: 'ucs-socket-head' },
        h('span', { class: 'ucs-socket-title', text: `AUGMENTATIONS · ${frame.name.toUpperCase()}` }),
        closeDrawerBtn,
      ),
    );

    for (const socketSlot of ['lens', 'cue'] as const) {
      const mounted = frame.sockets[socketSlot];
      const slotLabel = socketSlot === 'lens' ? 'OPTIC LENS' : 'CUE CORE';
      const row = h(
        'div',
        { class: 'ucs-socket-row', 'data-socket-slot': socketSlot },
        h(
          'div',
          { class: 'ucs-socket-slot-info' },
          h('span', { class: 'ucs-socket-slot-label', text: slotLabel }),
          h('span', {
            class: 'ucs-socket-slot-name',
            text: mounted ? mounted.name : 'EMPTY SOCKET',
          }),
        ),
      );
      if (mounted) {
        row.append(
          ui.button('UNSOCKET', () => intents.command({ type: 'unsocket', frameId: frame.id, socketSlot }), {
            key: `socket-drawer:unsocket:${socketSlot}`,
            testid: `unsocket-${socketSlot}`,
            cls: 'btn-small',
            sound: 'equip',
          }),
        );
      }
      socketDrawer.append(row);
    }

    if (bagGems.length > 0) {
      const candidates = h('div', { class: 'ucs-socket-candidates' });
      for (const gem of bagGems) {
        const tag = gem.kind === 'lens' ? 'LENS' : 'CUE';
        candidates.append(
          ui.button(
            `SOCKET ${tag}: ${gem.name}`,
            () => intents.command({ type: 'socket', frameId: frame.id, gemId: gem.id }),
            {
              key: `socket-drawer:gem:${gem.id}`,
              testid: `socket-gem-${gem.id}`,
              cls: 'btn-small',
              sound: 'equip',
            },
          ),
        );
      }
      socketDrawer.append(candidates);
    }

    if (frame.affixes.length > 0 || frame.effects.length > 0) {
      const affixesBox = h('div', { class: 'ucs-socket-affixes' });
      for (const a of frame.affixes) {
        affixesBox.append(h('span', { text: `${STAT_LABELS[a.stat]} ${fmtDelta(a.value)}` }));
      }
      for (const fx of frame.effects) {
        affixesBox.append(h('span', { text: `EFFECT: ${EFFECT_TEXT[fx] ?? fx}` }));
      }
      socketDrawer.append(affixesBox);
    }
  }

  return {
    el: socketDrawer,
    render: renderSocketDrawer,
    /** Frame whose sockets are shown, null while the drawer is closed. */
    selectedId: () => selectedSocketFrameId,
    open(frameId: number): void {
      selectedSocketFrameId = frameId;
      renderSocketDrawer();
    },
  };
}
