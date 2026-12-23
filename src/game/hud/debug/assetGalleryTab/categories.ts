export type GalleryCategory =
  'ALL' | 'TILESETS' | 'TEXTURES' | 'CHARACTERS' | 'ENEMIES' | 'BOSSES' | 'WEAPONS' | 'LANDMARKS' | 'PROPS';

export const CATEGORIES: readonly GalleryCategory[] = [
  'ALL',
  'TILESETS',
  'TEXTURES',
  'CHARACTERS',
  'ENEMIES',
  'BOSSES',
  'WEAPONS',
  'LANDMARKS',
  'PROPS',
];

export interface GalleryItem {
  readonly category: Exclude<GalleryCategory, 'ALL'>;
  readonly searchText: string;
  readonly render: () => HTMLElement;
}
export const hexCss = (c: number): string => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;
