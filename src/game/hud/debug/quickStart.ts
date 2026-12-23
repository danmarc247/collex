import { DEBUG_LEVELS, DEBUG_WEAPONS } from '../../../shared/debugBuilds';
import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import { CHASSIS_PROFILE_IDS, CHASSIS_PROFILES } from '../../../sim/systems/chassisProfiles';
import { reviews } from '../../contracts/reviews';
import { h, setText } from '../dom';
import { formatBindingCode } from '../settings';
import type { DebugAction, HudState } from '../state';
import './quickStart.css';

const label = (s: string) => s.replace(/[_-]/g, ' ').toUpperCase();
export function quickStart(fire: (action: DebugAction) => void, close: () => void) {
  const el = h('section', { class: 'dbg-quick', 'aria-label': 'Quick setup' });
  const header = (text: string) => h('h4', { class: 'dbg-group-title', text });
  const row = (text: string) => h('div', { class: 'dbg-quick-row' }, h('strong', { text }));
  const status = h('div', { class: 'mono small', 'aria-live': 'polite' });
  const plus = row('GIVE LEVELS');
  for (const levels of [1, 5, 10, 30]) {
    const b = h('button', { class: 'dbg-btn', type: 'button', text: levels === 30 ? 'MAX' : `+${levels}` });
    b.onclick = () => fire({ type: 'level_up', levels });
    plus.append(b);
  }
  el.append(header('QUICK SETUP · REPLACES EQUIPPED GEAR AND ACTIONS · BAG UNCHANGED'), status, plus);
  const builds: { b: HTMLButtonElement; profile: string; level: number }[] = [];
  for (const profile of CHASSIS_PROFILE_IDS) {
    const name = CHASSIS_PROFILES[profile].name;
    const line = row(name);
    line.firstElementChild?.append(h('small', { text: label(DEBUG_WEAPONS[profile]) }));
    for (const level of DEBUG_LEVELS) {
      const text = level === 1 ? '1 · NAKED' : String(level);
      const b = h('button', {
        type: 'button',
        class: 'dbg-btn',
        text,
        'aria-label': `${name} level ${text}`,
      });
      b.onclick = () => fire({ type: 'debug_build', level, profile });
      line.append(b);
      builds.push({ b, profile, level });
    }
    el.append(line);
  }
  function jump(destination: string, text = label(destination)) {
    const b = h('button', { class: 'dbg-btn', type: 'button', text, 'data-destination': destination });
    b.onclick = () => {
      fire({ type: 'debug_jump', destination });
      close();
    };
    return b;
  }
  el.append(header('JUMP · CURRENT CHARACTER'));
  for (const sector of Object.values(SECTOR_CATALOG)) {
    const line = row(`SECTOR ${sector.code}`);
    line.classList.add('dbg-travel');
    line.append(
      jump(sector.hubTileset, `OUTPOST ${sector.code}`),
      ...sector.zoneTilesets.map((id) => jump(id)),
    );
    el.append(line);
  }

  plus.classList.add('dbg-grants');
  plus.append(jump('zone0_prologue', 'PROLOGUE'), jump(SECTOR_CATALOG[5].finaleTileset, 'FINALE'));
  const rooms = h('details', {}, h('summary', { text: 'ALL REVIEW ROOMS ↗ · TEMPORARY CHARACTERS' }));
  const links = h('div', { class: 'dbg-grid' });
  for (const r of reviews) {
    const query = new URLSearchParams({ review: r.id });
    if (new URLSearchParams(location.search).get('forceWebGL') === '1') query.set('forceWebGL', '1');
    const link = h('a', {
      class: 'dbg-btn accent',
      href: `?${query}`,
      target: '_blank',
      rel: 'noopener',
      text: `${label(r.id)} ↗`,
      title: r.check,
    });
    if (r.id === 'dialogue-room') plus.append(link);
    else links.append(link);
  }
  rooms.append(links);
  el.append(rooms);
  let previous = '';
  let lastBindings: HudState['settings']['bindings'] | undefined;
  const actions = ['skill1', 'skill2', 'skill3', 'skill4'] as const;
  const lastIds: (string | null | undefined)[] = [];
  let previousCharacter: HudState['character'];
  function update(s: HudState) {
    const c = s.character;
    if (
      previousCharacter === c &&
      lastBindings === s.settings.bindings &&
      actions.every((_, i) => lastIds[i] === s.skills?.slots[i]?.skillId)
    )
      return;
    previousCharacter = c;
    lastBindings = s.settings.bindings;
    const keys = actions.map((action, i) => {
      lastIds[i] = s.skills?.slots[i]?.skillId;
      const key = s.settings.bindings[action]?.[0];
      return `${key ? formatBindingCode(key) : 'Unbound'} · ${label(s.skills?.slots[i]?.skillId ?? '—')}`;
    });
    const id = c?.chassisProfileId;
    const text = (id ? `${CHASSIS_PROFILES[id].name} LV ${c.level}   |   ` : '') + keys.join('   /   ');
    if (text === previous) return;
    previous = text;
    setText(status, text);
    for (const entry of builds)
      entry.b.setAttribute('aria-pressed', String(entry.profile === id && entry.level === c?.level));
  }
  return { el, update };
}
