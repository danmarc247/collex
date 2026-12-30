import type { Item } from '../../../sim/items';
import { armourPicture } from '../../contracts/impossibleArmour';
import { impossibleFile, impossibleOf } from '../../contracts/impossibleArsenal';
import { h } from '../dom';
import { itemIcon } from '../itemIcons';
import './portrait.css';

// Row-major order in scripts/blender/inventory-atlas.sh. Keep the drawn icon until the atlas is decoded.
const plates = [
  'halberd',
  'baton',
  'shotgun',
  'rifle',
  'proptool',
  'head',
  'chest',
  'gloves',
  'boots',
  'lanyard',
];

export function itemPortrait(item: Item, size: number) {
  const icon = itemIcon(item, size);
  const model = item.kind === 'weapon' ? item.weaponClass : item.kind;
  const index = model ? plates.indexOf(model) : -1;
  if (index < 0) return icon;
  const photo = h('img', { alt: '', decoding: 'async', draggable: 'false' });
  const el = h('span', { class: 'gear-portrait', 'aria-hidden': 'true', 'data-model': model }, icon, photo);
  const own = impossibleOf(item) ?? armourPicture(item);
  if (own) {
    el.setAttribute('data-own', own);
  } else {
    photo.style.setProperty('left', `${-(index % 5) * 100}%`);
    photo.style.setProperty('top', index < 5 ? '0' : '-100%');
  }
  photo.addEventListener('load', () => el.setAttribute('data-ready', 'true'), { once: true });
  photo.src = own ? impossibleFile(own, 'webp') : `${import.meta.env.BASE_URL}assets/field/inventory.webp`;
  return el;
}
