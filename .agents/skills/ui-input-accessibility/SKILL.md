---
name: ui-input-accessibility
description: Use when building the HUD, menus, settings screens, text display, fonts, translations, or keyboard, mouse, gamepad and touch input for the game.
---

# HUD, input, text, accessibility

## HUD and menus

- HTML and CSS layered over the canvas. No UI text inside the 3D scene.
- The HUD reads from the `zustand/vanilla` store (`hud.subscribe(render)`), which the game fills once per frame. The HUD never reads the ECS or the scene directly.
- Menus are real buttons and form controls, so keyboard focus, gamepad focus and screen readers work without extra code.
- Layout must hold from a phone in landscape to a wide desktop window.

## Input

- One action map: devices produce actions (`move`, `look`, `jump`, `interact`, `pause`); systems consume actions only.
- Keyboard and mouse: standard events, Pointer Lock for mouse look.
- Gamepad: the browser Gamepad API, polled once per frame.
- Touch: `nipplejs@1.0.4` for virtual sticks. It needs `window` at import: load it dynamically and only on touch devices. Not executed in testing; read its types first.
- Bindings are data, rebindable in settings and stored with them.
- Tests drive the game with `window.__game.setActions(...)`, not synthetic key events.

## Text and fonts

- Fonts are self-hosted: `@fontsource/noto-sans@5.3.1`. No requests to font or script hosts at runtime.
- One language (the default): keep strings in one `strings.ts` table, not scattered through code.
- Several languages (see `GAME.md`): `i18next@27.2.15`.

```ts
import i18next from 'i18next';
await i18next.init({ lng: 'en', resources: { en: { translation: { hp: 'HP {{v}}', item_one: '{{count}} item', item_other: '{{count}} items' } } } });
i18next.t('hp', { v: 93 });  i18next.t('item', { count: 2 });
```

## Settings every game gets

- Key and button remapping.
- Volume: master, music, effects.
- Subtitles for all spoken or story lines, with a text size option.
- Reduced motion, defaulting to the system `prefers-reduced-motion`: turns off camera shake and strong screen effects.
- No information carried by colour alone (add shape, icon or text).
- Graphics quality tier override.

Settings are saved with `idb-keyval` and applied before the first frame.

## Accessibility check

`@axe-core/playwright@4.14.1` in the e2e suite (not executed in testing; read its README):

```ts
import AxeBuilder from '@axe-core/playwright';
const results = await new AxeBuilder({ page }).analyze();
expect(results.violations).toEqual([]);
```

Run it on each menu and settings screen.
