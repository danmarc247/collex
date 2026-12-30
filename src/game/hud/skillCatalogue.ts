import { h } from './dom';
import type { ResolvedSkillCategory, SkillCatalogItem } from './skillProviderRegistry';
import './skillCatalogue.css';

/** Keep the next unlock visible and preserve keyboard focus across catalogue toggles. */
export function catalogue(
  activeCat: ResolvedSkillCategory,
  tabsEl: HTMLElement,
  showAll: boolean,
  toggle: () => void,
) {
  const available = activeCat.skills.filter((s) => s.eligible);
  const later = activeCat.skills
    .filter((s) => !s.eligible)
    .sort((a, b) => (a.unlockLevel ?? Infinity) - (b.unlockLevel ?? Infinity));
  const next = later[0];
  const focused = available.length && later.length > 1;
  const visible = focused && !showAll ? [...available, ...later.slice(0, 1)] : [...available, ...later];
  if (focused) {
    const expand = h('button', {
      type: 'button',
      class: 'slc-catalogue',
      'data-testid': 'skill-catalogue',
      'aria-expanded': String(showAll),
      text: showAll ? 'Show ready skills' : `All skills (${activeCat.skills.length})`,
    });
    expand.addEventListener('click', () => {
      toggle();
      tabsEl.querySelector?.<HTMLButtonElement>('.slc-catalogue')?.focus({ preventScroll: true });
    });
    tabsEl.append(expand);
  }

  return { visible, next };
}

export function skillBadge(skill: SkillCatalogItem, boundIdx: number, next: SkillCatalogItem | undefined) {
  return boundIdx >= 0
    ? h('span', { class: 'slc-badge is-bound', text: `SLOT ${boundIdx + 1}` })
    : !skill.eligible
      ? h('span', {
          class: 'slc-badge is-locked',
          text: skill.unlockLevel ? `${skill === next ? 'NEXT · ' : ''}LV ${skill.unlockLevel}` : 'LOCKED',
        })
      : null;
}
