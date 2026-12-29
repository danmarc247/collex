import { h } from '../dom';

/** Keep the selected service through purchases, even if a section disappears. */
export function vendorServices() {
  let selected: string | undefined;
  return {
    reset() {
      selected = undefined;
    },
    group(sections: HTMLElement[]) {
      if (sections.length < 2) return sections;
      const headings = sections.map((s) => (s.children[0]?.tagName === 'H3' ? s.children[0] : null));
      const titles = headings.map((h) => h?.textContent ?? '');
      const active = selected === '' ? -1 : Math.max(0, titles.indexOf(selected ?? 'STOCK'));
      return sections.map((section, i) => {
        const heading = headings[i];
        if (!heading) return section;
        const title = titles[i] ?? '';
        const summary = h('summary', { text: title, 'data-key': `service:${title}` });
        heading.remove();
        const details = h('details', { class: 'vendor-service', name: 'vendor-service' }, summary, section);
        details.open = i === active;
        summary.addEventListener('click', () => {
          selected = details.open ? '' : title;
        });
        return details;
      });
    },
  };
}
