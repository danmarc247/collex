/**
 * The motion that menus and screens open and close with. To add a style: one CSS file in
 * `screenMotionStyles/`, its import and its id here. To make it the game's motion, change the default.
 */
import './screenMotion.css';
import './screenMotionStyles/fade.css';
import './screenMotionStyles/line.css';

export const SCREEN_MOTION_STYLES = ['line', 'fade'] as const;
export type ScreenMotionStyle = (typeof SCREEN_MOTION_STYLES)[number];
export const DEFAULT_SCREEN_MOTION: ScreenMotionStyle = 'line';

/** The style without any light, used while *Reduce flashing* is on. */
export const CALM_SCREEN_MOTION: ScreenMotionStyle = 'fade';

/** The active style; `?motion=<id>` tries another one without a code change. */
export function screenMotionStyle(
  search = typeof window === 'undefined' ? '' : window.location.search,
): ScreenMotionStyle {
  const asked = new URLSearchParams(search).get('motion');
  return SCREEN_MOTION_STYLES.find((id) => id === asked) ?? DEFAULT_SCREEN_MOTION;
}
