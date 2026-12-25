/** A rectangle in CSS pixels of the window. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** True when the two rectangles come closer than `gap` pixels. */
export const boxesMeet = (a: Readonly<ScreenBox>, b: Readonly<ScreenBox>, gap = 0): boolean =>
  a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;
