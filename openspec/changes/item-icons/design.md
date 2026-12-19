## Design language

One rule set for all icons, so the set reads as one hand:

- **Grid:** `viewBox="0 0 24 24"`. Points sit on whole or half units. Live area is 2 to 22; nothing touches the edge.
- **Stroke:** one weight, 1.25 units, `stroke="currentColor"`, `fill="none"`, `stroke-linecap="square"`, `stroke-linejoin="miter"`, `vector-effect="non-scaling-stroke"` so the line stays a hairline at 24, 48 and 96 px.
- **No** gradients, filters, glow, shadows, opacity ramps or rounded "app icon" corners. Circles and arcs only where the object is round (a lens, a muzzle, a goggle).
- **Accent:** at most one small solid block per icon (`fill="currentColor"`), used for the part that makes the object what it is (the shock head of a baton, the lens of an optic, the badge photo). It is the only fill.
- **Measurement mark:** each icon carries one small technical mark in a corner or along an edge: a dimension tick pair, a centre cross, or a three-tick scale. It ties the set to the telemetry HUD (ref-11) and is never larger than 4 units. It is left out when an icon is drawn smaller than 40 px, where it would be two or three pixels of noise beside the object.
- **View:** flat elevation, no perspective. Weapons in side profile, lying on a rising 30 degree line from lower left to upper right, long weapons using the full diagonal. Gear in front elevation, symmetric about x = 12. Gems (lens, cue) as a plan view inside a hex outline, since the world is a hex grid.
- **Family likeness:** bases of one class share a skeleton and differ in one clear feature, so class reads first and the individual second (three pole-cannons share the pole; the head differs).
- **Empty slot placeholders:** the slot's generic outline drawn dashed (`stroke-dasharray="1.5 2"`), no accent, no mark.

## Data form

Icons are stored as path data strings (`d` attributes plus optional accent rectangles and circles) in one TypeScript table keyed by base id, built into `SVGElement`s by one function. No `innerHTML` with unchecked strings: elements are created with `createElementNS`.

## Lookup and fallback

`itemIcon(item)` looks up `item.base`; an unknown base falls back to its kind (weapon class, slot, lens, cue, prop), so a new base added later still shows a sensible icon and a unit test names the gap.

## Accessibility

Icons are decorative next to the item's name: `aria-hidden="true"`, `focusable="false"`. The cell's accessible label keeps the name and the tier in words.

## Performance

Icons are created when a cell is built and reused while the cell shows the same item (the existing `itemSig` check); no per-frame DOM work. The set adds no request and less than about 12 kB gzip to the HUD chunk.
