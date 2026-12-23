/**
 * Loot filter editor, a tab of the Options dialog. Every change is saved at once through the settings
 * intent. Values are cycle buttons and checkboxes, so mouse, keyboard and controller work alike.
 */
import './lootFilter.css';
import { AFFIXES, BASES, GEMS, type Item, TIER_NAMES, type Tier } from '../../sim/items';
import { ITEM_SLOTS, WEAPON_CLASS_NAMES } from '../../sim/items/types';
import {
  DEFAULT_LOOT_FILTER,
  LOOT_PRESETS,
  type LootAction,
  type LootPreset,
  type LootRule,
  MAX_RULES,
  NEVER_HIDE,
  presetFilter,
} from '../lootFilter';
import {
  countMatches,
  filterOf,
  following,
  type ListCondition,
  moveRule,
  newRule,
  SAMPLE_COUNT,
  sampleDrops,
  withTier,
  withValue,
} from '../lootFilterEdit';
import { h } from './dom';
import type { OptionsTabDefinition } from './settings';
import { STR } from './strings';

const text = STR.lootFilter;
const TIERS: readonly (Tier | undefined)[] = [undefined, 1, 2, 3, 4, 5, 6];

/** What each list condition offers: stored value and shown name. */
const CHOICES: Readonly<Record<ListCondition, readonly (readonly [string, string])[]>> = {
  kinds: [...ITEM_SLOTS.map((slot) => [slot, STR.slots[slot]] as const), ...Object.entries(text.gems)],
  weaponClasses: Object.entries(WEAPON_CLASS_NAMES),
  bases: [...BASES, ...GEMS].map((base) => [base.id, base.name]),
  affixGroups: Object.entries(text.groups),
  affixIds: AFFIXES.map((affix) => [affix.id, affix.text.replaceAll('{v}', 'X')]),
};
const FIELDS = Object.keys(CHOICES) as ListCondition[];

function tierRange({ tierMin, tierMax }: LootRule['conditions']): string | null {
  if (tierMin === undefined && tierMax === undefined) return null;
  if (tierMin !== undefined && tierMin === tierMax) return `${text.tier} ${tierMin}`;
  if (tierMax === undefined) return `${text.tier} ${tierMin} ${text.andUp}`;
  return tierMax === 1 ? `${text.tier} 1` : `${text.tier} ${tierMin ?? 1} ${text.range} ${tierMax}`;
}

/** Which items a rule is about, for example "Tier 1 to 3 · BOOTS". */
function describeConditions(rule: LootRule): string {
  const parts = [tierRange(rule.conditions)];
  for (const field of FIELDS) {
    const chosen: readonly string[] = rule.conditions[field] ?? [];
    const names = CHOICES[field].filter(([value]) => chosen.includes(value)).map(([, name]) => name);
    if (names.length)
      parts.push(names.length > 2 ? `${text.fields[field]}: ${names.length}` : names.join(', '));
  }
  return parts.filter(Boolean).join(' · ') || text.everyItem;
}

function describeAction({ label, beam, sound }: LootAction): string {
  return [
    `${text.label} ${text.labels[label]}`,
    `${text.beam} ${beam ? text.beams.on : text.beams.off}`,
    `${text.sound} ${text.sounds[sound]}`,
  ].join(' · ');
}

export const lootFilterTab: OptionsTabDefinition = {
  id: 'loot',
  label: text.tab,
  order: 25,
  mount(container, { ui, intents }) {
    const root = h('div', { class: 'opt-group loot-filter' });
    container.append(root);

    let filter = DEFAULT_LOOT_FILTER;
    let items: readonly Item[] = [];
    let level = 0;
    let samples: readonly Item[] = [];
    let drawn = false;
    /** The rule that shows its fields, and the open list of choices in it. */
    let open: number | null = null;
    let openField: ListCondition | null = null;
    /** A preset pressed once while own rules are at stake. */
    let asked: LootPreset | null = null;

    function commit(rules: readonly LootRule[], focus?: string) {
      asked = null;
      filter = filterOf(rules);
      render(focus);
      intents.settings({ lootFilter: filter });
    }
    const change = (index: number, patch: Partial<LootRule>) =>
      commit(filter.rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));

    const button = (id: string, title: string, run: () => void, label?: string, disabled = false) =>
      ui.button(title, run, {
        key: `loot:${id}`,
        testid: `loot-${id}`,
        cls: 'btn-small',
        label,
        disabled,
      });
    const checkbox = (id: string, title: string, checked: boolean, run: () => void, label?: string) => {
      const input = h('input', {
        type: 'checkbox',
        id: `loot-${id}`,
        'data-key': `loot:${id}`,
        'data-testid': `loot-${id}`,
        'aria-label': label,
        checked,
      });
      input.addEventListener('change', () => {
        ui.sound('click');
        run();
      });
      return h(
        'div',
        { class: 'set-row set-row-check' },
        input,
        h('label', { for: `loot-${id}`, text: title }),
      );
    };

    function presetRow(): HTMLElement {
      const row = h('div', { class: 'loot-row', role: 'group', 'aria-label': text.presetsLabel });
      for (const preset of LOOT_PRESETS) {
        const b = button(`preset-${preset}`, asked === preset ? text.replace : text.presets[preset], () => {
          if (filter.preset === 'custom' && asked !== preset) {
            asked = preset;
            render();
            return;
          }
          open = null;
          commit(presetFilter(preset).rules);
        });
        b.setAttribute('aria-pressed', String(filter.preset === preset));
        row.append(b);
      }
      const name = filter.preset === 'custom' ? text.custom : text.presets[filter.preset];
      row.append(
        h('span', { role: 'status', 'data-testid': 'loot-preset-status', text: `${text.active}: ${name}` }),
      );
      return row;
    }

    function choices(rule: LootRule, index: number, field: ListCondition): HTMLElement {
      const chosen: readonly string[] = rule.conditions[field] ?? [];
      const shown = openField === field;
      const state = chosen.length ? `${chosen.length} ${text.chosen}` : text.any;
      const toggle = button(`${field}-${index}`, `${text.fields[field]}: ${state}`, () => {
        openField = shown ? null : field;
        render();
      });
      toggle.setAttribute('aria-expanded', String(shown));
      const box = h('div', { class: 'loot-choices' }, toggle);
      if (!shown) return box;
      const list = h('div', { class: 'loot-options', role: 'group', 'aria-label': text.fields[field] });
      for (const [value, name] of CHOICES[field])
        list.append(
          checkbox(`${field}-${value}`, name, chosen.includes(value), () =>
            change(index, { conditions: withValue(rule.conditions, field, value) }),
          ),
        );
      box.append(list);
      return box;
    }

    function fields(rule: LootRule, index: number): HTMLElement {
      const { conditions, action } = rule;
      const tier = (end: 'tierMin' | 'tierMax', title: string) => {
        const now = conditions[end];
        return button(`${end}-${index}`, `${title}: ${now ? `${now} ${TIER_NAMES[now]}` : text.any}`, () =>
          change(index, { conditions: withTier(conditions, end, following(TIERS, now)) }),
        );
      };
      const act = (patch: Partial<LootAction>) => change(index, { action: { ...action, ...patch } });
      return h(
        'div',
        { class: 'loot-fields' },
        h(
          'div',
          { class: 'loot-row' },
          button(`label-${index}`, `${text.label}: ${text.labels[action.label]}`, () =>
            act({ label: following(['full', 'compact', 'hidden'], action.label) }),
          ),
          button(`beam-${index}`, `${text.beam}: ${action.beam ? text.beams.on : text.beams.off}`, () =>
            act({ beam: !action.beam }),
          ),
          button(`sound-${index}`, `${text.sound}: ${text.sounds[action.sound]}`, () =>
            act({ sound: following(['default', 'none', 'alert'], action.sound) }),
          ),
        ),
        h('div', { class: 'loot-row' }, tier('tierMin', text.from), tier('tierMax', text.to)),
        ...FIELDS.map((field) => choices(rule, index, field)),
      );
    }

    function ruleRow(rule: LootRule, index: number): HTMLElement {
      const last = filter.rules.length - 1;
      const name = `${text.rule} ${index + 1}`;
      const spoken = (what: string) => `${name}, ${what.toLowerCase()}`;
      const move = (to: number, way: 'up' | 'down') => {
        if (open === index) open = to;
        else if (open === to) open = index;
        commit(moveRule(filter.rules, index, to), `${way}-${to}`);
      };
      const edit = button(
        `edit-${index}`,
        open === index ? text.done : text.edit,
        () => {
          open = open === index ? null : index;
          openField = null;
          render();
        },
        spoken(open === index ? text.done : text.edit),
      );
      edit.setAttribute('aria-expanded', String(open === index));
      const counts = `${countMatches(rule, samples)} of ${SAMPLE_COUNT} ${text.sampleDrops} · ${countMatches(rule, items)} of ${items.length} ${text.inBag}`;
      return h(
        'li',
        { class: `loot-rule${rule.enabled ? '' : ' is-off'}` },
        h(
          'div',
          { class: 'loot-rule-text' },
          h('strong', { text: `${index + 1}. ${describeConditions(rule)}` }),
          h('span', { text: describeAction(rule.action) }),
          h('span', { class: 'loot-count', 'data-testid': `loot-count-${index}`, text: counts }),
        ),
        h(
          'div',
          { class: 'loot-row' },
          checkbox(
            `on-${index}`,
            text.enabled,
            rule.enabled,
            () => change(index, { enabled: !rule.enabled }),
            spoken(text.enabled),
          ),
          button(`up-${index}`, text.up, () => move(index - 1, 'up'), spoken(text.up), index === 0),
          button(
            `down-${index}`,
            text.down,
            () => move(index + 1, 'down'),
            spoken(text.down),
            index === last,
          ),
          edit,
          button(
            `delete-${index}`,
            text.remove,
            () => {
              if (open === index) open = null;
              else if (open !== null && open > index) open--;
              const rules = filter.rules.filter((_, i) => i !== index);
              commit(rules, rules.length ? `delete-${Math.min(index, rules.length - 1)}` : 'add');
            },
            spoken(text.remove),
          ),
        ),
        open === index && fields(rule, index),
      );
    }

    function alwaysNote(): HTMLElement {
      const rules = (Object.keys(NEVER_HIDE) as (keyof typeof NEVER_HIDE)[]).filter((id) => NEVER_HIDE[id]);
      return h(
        'div',
        { class: 'loot-always', 'data-testid': 'loot-always' },
        h('strong', { text: text.alwaysTitle }),
        h('ul', {}, ...rules.map((id) => h('li', { text: text.always[id] }))),
      );
    }

    /** `focus` names the control to focus; without it the focused control keeps the focus. */
    function render(focus?: string) {
      const active = document.activeElement;
      const key =
        focus !== undefined
          ? `loot:${focus}`
          : active instanceof HTMLElement && root.contains(active)
            ? active.dataset.key
            : undefined;
      const isFull = filter.rules.length >= MAX_RULES;
      root.replaceChildren(
        h('p', { class: 'loot-intro', text: text.intro }),
        presetRow(),
        filter.rules.length
          ? h('ol', { class: 'loot-rules', 'data-testid': 'loot-rules' }, ...filter.rules.map(ruleRow))
          : h('p', { 'data-testid': 'loot-rules', text: text.empty }),
        h(
          'div',
          { class: 'loot-row' },
          button(
            'add',
            text.add,
            () => {
              open = filter.rules.length;
              openField = null;
              commit([...filter.rules, newRule()], `edit-${filter.rules.length}`);
            },
            undefined,
            isFull,
          ),
          isFull && h('span', { text: text.full }),
        ),
        alwaysNote(),
      );
      drawn = true;
      if (!key) return;
      const target = [...root.querySelectorAll<HTMLElement>('[data-key]')].find(
        (el) => el.dataset.key === key,
      );
      target?.focus({ preventScroll: focus === undefined });
    }

    return {
      update(state) {
        // Options stays mounted during play; the bag changes often and nobody reads the counts then.
        if (container.closest?.('.dlg')?.hasAttribute('hidden') !== false) return;
        const nextLevel = state.character?.level ?? 1;
        const next = state.settings.lootFilter;
        if (drawn && next === filter && state.items === items && nextLevel === level) return;
        if (next !== filter) {
          open = null;
          asked = null;
        }
        if (nextLevel !== level) samples = sampleDrops(nextLevel);
        level = nextLevel;
        items = state.items;
        filter = next;
        render();
      },
      dispose: () => root.remove(),
    };
  },
};
