import { createActionDock } from './actionDock';
import { createBarks } from './barks';
import { createCollapseOverlay } from './collapse';
import { createConversation } from './conversation';
import type { ModalBackdrop } from './dialog';
import { h } from './dom';
import { createDecayFx } from './effects';
import { createEnemyBars, createFloats, createLoot } from './floats';
import { createHints } from './hints';
import { createHubNameplates } from './hubLabels';
import { createUnlockMarks } from './levelUp';
import { createMinimap } from './minimap';
import type { OverlayController } from './overlayMachine';
import type { Part } from './part';
import { registerPlayWidgets } from './playWidgets';
import { createPrompt } from './prompt';
import { createHudSlotRegistry } from './slotRegistry';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';
import { createWordReveal } from './wordReveal';

interface PlayLayerOptions {
  debugTrigger: HTMLElement;
  ui: Ui;
  intents: HudIntents;
  backdrop: ModalBackdrop;
  overlay: OverlayController;
  menusOpen: () => boolean;
  openAtlas: () => void;
  onToggleSkillLoadout: () => void;
}
export function createPlayLayer({
  debugTrigger,
  ui,
  intents,
  backdrop,
  overlay,
  menusOpen,
  openAtlas,
  onToggleSkillLoadout,
}: PlayLayerOptions) {
  // Playing layer (always mounted, hidden outside play and pause).
  const decayFx = createDecayFx();
  const minimap = createMinimap({ onOpenAtlas: openAtlas, onTravel: intents.travelToWaypoint });
  const prompt = createPrompt();
  const conversation = createConversation(ui, intents, { backdropEl: backdrop.el });
  const reveal = createWordReveal(() => intents.uiSound('word'));
  const barks = createBarks(() => conversation.isOpen(), reveal);
  const collapseOverlay = createCollapseOverlay(intents);
  const hints = createHints(() => overlay.isOpen() || minimap.isExpanded() || menusOpen());
  const actionDock = createActionDock(intents, { onToggleSkillLoadout });
  const floats = createFloats();
  const enemyBars = createEnemyBars();
  const loot = createLoot((id, wx, wz) => {
    if (intents.pickupDrop) intents.pickupDrop(id, wx, wz);
    else intents.command({ type: 'pickup_item', dropEntityId: id });
  });
  const fps = h('div', { class: 'fps', hidden: true });

  const playing = h('div', { class: 'layer-play' });
  const bl = h('div', { class: 'zone zone-bl' });
  const tl = h('div', { class: 'zone zone-tl' });
  const tc = h('div', { class: 'zone zone-tc' });
  const tr = h('div', { class: 'zone zone-tr' }, minimap.el, fps);
  const bc = h(
    'div',
    { class: 'zone zone-bc' },
    prompt.el,
    conversation.el,
    barks.el,
    actionDock.el,
    hints.el,
  );
  const br = h('div', { class: 'zone zone-br' });
  const overlayZone = h('div', { class: 'zone zone-overlay' });
  const hubNames = createHubNameplates([tl, tc, tr, debugTrigger], actionDock.el);
  playing.append(hubNames.el, loot.el, enemyBars.el, floats.el, bl, tl, tc, tr, bc, br);
  const slotRegistry = createHudSlotRegistry<HudState>({
    tl,
    tc,
    tr,
    bl,
    bc,
    br,
    overlay: overlayZone,
  });
  const unlockMarks = createUnlockMarks(actionDock.gearBtn);
  let prevOverlay = overlay.state;
  const stopWatchingOverlay = overlay.subscribe((next) => {
    if (prevOverlay === 'inventory' && next !== 'inventory') unlockMarks.sheetClosed();
    prevOverlay = next;
  });
  let prevHudState: HudState | null = null;
  registerPlayWidgets(slotRegistry, intents, reveal);
  const parts: Part[] = [
    decayFx,
    minimap,
    prompt,
    conversation,
    barks,
    actionDock,
    hints,
    enemyBars,
    floats,
    loot,
  ];

  return {
    decayFx,
    playing,
    overlayZone,
    slotRegistry,
    minimap,
    conversation,
    actionDock,
    collapseOverlay,
    fps,
    update(s: HudState, inPlay: boolean) {
      unlockMarks.update(s);
      if (inPlay) for (const p of parts) p.update(s);
      else {
        decayFx.update(s);
        actionDock.rest();
      }
      slotRegistry.updateAll(s, prevHudState);
      if (inPlay) hubNames.update(s);
      prevHudState = s;
    },
    dispose() {
      stopWatchingOverlay();
      hubNames.dispose();
      unlockMarks.dispose();
      barks.dispose?.();
      reveal.dispose();
      minimap.dispose?.();
      conversation.dispose?.();
      actionDock.dispose();
    },
  };
}
