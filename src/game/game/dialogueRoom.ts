import { hexToWorld } from '../../sim/core';
import { HUB_CREW_IDS } from '../../sim/npc/crewCast';
import { h } from '../contracts/dom';
import type { StoryConversation } from '../contracts/hudState';
import { formatSpeakerDisplayName } from '../contracts/speakerName';
import { tagValue } from '../contracts/storyTag';
import { castIndex, rehearse } from '../story/rehearsal';
import { getSharedHubNpcCache } from '../view/actors/hubNpcView/cache';
import { loadHubCrew } from '../view/actors/hubNpcView/crewBodies';
import { createNpcSlot } from '../view/actors/hubNpcView/slot';
import type { ViewContext } from '../view/types';
import type { Point } from './targets';
import './dialogueRoom.css';

function selector(name: string, values: string[]) {
  const control = h('select', { 'aria-label': name });
  for (const value of values) control.add(new Option(value, value));
  return control;
}

export async function dialogueRoom(ctx: Pick<ViewContext, 'camera' | 'scene'>) {
  const response = await fetch(`${import.meta.env.BASE_URL}story/collex.json`);
  if (!response.ok) throw Error('Cannot load dialogue room story');
  const [json] = await Promise.all([response.text(), loadHubCrew()]);
  const cast = castIndex(json);
  const sector = selector('Sector', [
    'I · Outpost-04',
    'II · Foundry',
    'III · Gallery',
    'IV · Bleach',
    'V · Collapse',
  ]);
  const mode = selector('Story state', [
    'fresh',
    'compliant',
    'resistant',
    'quiet',
    'courtesy',
    'audit',
    'renewal',
  ]);
  const knot = selector('Conversation', []);
  const talk = h('button', { type: 'button', text: 'Talk' });
  const prompt = h('strong', { text: 'Approach a speaker' });
  const controls = h('aside', { class: 'dialogue-tools' }, sector, mode, prompt, knot, talk);
  const overlay = h('div', { class: 'dialogue-room', hidden: true }, controls);
  // Keep the first conversation within reach even if another speaker joins the roster.
  const roster = [...cast].sort(([a], [b]) => a.localeCompare(b));
  const pell = roster.findIndex(([id]) => id === 'merchant');
  if (pell >= 0) roster.splice(14, 0, ...roster.splice(pell, 1));
  const slots = roster.map(([id, knots], i) => {
    const role =
      HUB_CREW_IDS.find((r) => r === id || (r === 'pell' && id === 'merchant')) ??
      HUB_CREW_IDS[i % HUB_CREW_IDS.length] ??
      'pell';
    const slot = createNpcSlot(id, role, getSharedHubNpcCache());
    const { x, z } = hexToWorld(4 + 4 * (i % 5), 4 + 4 * Math.floor(i / 5));
    slot.root.position.set(x, 0, z);
    slot.root.visible = true;
    ctx.scene.add(slot.root);
    const name = formatSpeakerDisplayName(id)?.replaceAll('_', ' ') ?? id;
    const label = h('span', { class: 'dialogue-name', text: name });
    overlay.append(label);
    return { x, z, slot, label, name, knots };
  });
  document.body.append(overlay);
  let near: (typeof slots)[number] | undefined;
  let ink: ReturnType<typeof rehearse> | undefined;
  let conversation: StoryConversation | null = null;
  let asked = 0;
  function refresh() {
    knot.replaceChildren();
    prompt.textContent = near?.name ?? 'Approach a speaker';
    knot.hidden = talk.hidden = !near;
    const depth = sector.selectedIndex;
    const hub = ['hub_', 'hub2_', 'hub3_', 'hub4_', 'hub5_'][depth] ?? 'hub_';
    const greeting =
      ['greet_', 'greet_foundry_', 'greet_gallery_', 'greet_bleach_', 'greet_collapse_'][depth] ?? 'greet_';
    const rank = (k: string) => {
      if (
        mode.selectedIndex >= 3 &&
        k.startsWith(
          mode.value === 'renewal' ? 'renewed_' : depth === 0 ? 'post_story_' : `post_story_${hub}`,
        )
      )
        return 0;
      if (k.startsWith('interview_')) return 0;
      if (mode.value === 'fresh' && k.startsWith(hub) && k.endsWith('_arrival')) return 0;
      if (k.startsWith(hub)) return 1;
      if (k.startsWith(greeting)) return 2;
      if (k.startsWith('chapter_')) return 3;
      return 4;
    };
    for (const key of [...(near?.knots ?? [])].sort((a, b) => rank(a) - rank(b)))
      knot.add(new Option(key.replaceAll('_', ' '), key));
  }
  function close() {
    ink = undefined;
    conversation = null;
  }
  function read() {
    if (!ink) return;
    const lines = [];
    while (ink.canContinue) {
      const line = ink.Continue()?.trim();
      const speaker = tagValue(ink.currentTags, 'speaker') ?? 'stage';
      if (line) lines.push({ speaker, line });
    }
    const choices = ink.currentChoices.map(({ index, text }) => ({ index, text }));
    if (!lines.length && !choices.length) return close();
    conversation = { lines, choices, asked: ++asked };
  }
  function interact() {
    if (!near || conversation || !knot.value) return false;
    ink = rehearse(json, knot.value, sector.selectedIndex, mode.value);
    read();
    return true;
  }
  talk.onclick = () => {
    talk.blur();
    interact();
  };
  sector.onchange = mode.onchange = refresh;
  refresh();
  const p = ctx.camera.position.clone();
  return {
    interact,
    close,
    conversation: () => conversation,
    choose(index: number) {
      if (!ink?.currentChoices.length) return close();
      ink.ChooseChoiceIndex(index);
      read();
    },
    update(hero: Point, visible: boolean) {
      overlay.hidden = !visible || !!conversation;
      if (overlay.hidden) return;
      let closest: typeof near;
      let distance = 2.45;
      for (const s of slots) {
        const d = Math.hypot(s.x - hero.x, s.z - hero.z);
        if (d < distance) {
          closest = s;
          distance = d;
        }
        p.set(s.x, 2.1, s.z).project(ctx.camera);
        s.label.hidden = p.z > 1 || p.z < -1 || Math.abs(p.x) > 0.86 || Math.abs(p.y) > 0.55;
        if (!s.label.hidden)
          s.label.style.transform =
            'translate(' +
            Math.round(((1 + p.x) * innerWidth) / 2) +
            'px,' +
            Math.round(((1 - p.y) * innerHeight) / 2) +
            'px) translate(-50%,-100%)';
      }
      if (closest !== near) {
        near?.label.classList.remove('near');
        near = closest;
        near?.label.classList.add('near');
        refresh();
      }
    },
    dispose() {
      overlay.remove();
      for (const { slot } of slots) {
        slot.root.removeFromParent();
        slot.beaconMat?.dispose();
      }
    },
  };
}
