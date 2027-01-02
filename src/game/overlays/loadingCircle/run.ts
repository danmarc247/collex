/** The clock of the loading circle. Runs in a worker; without one, in the page. */
import type { CircleLook, CircleNews, CircleOrder } from './messages';
import { createCirclePainter, OPEN_SECONDS, type Paint2D } from './paint';
import { createLoadProgress, type LoadStep } from './progress';

/** The browser may hold back the frames of a worker while the page is busy: then this clock goes on. */
const SLOWEST_TICK_MS = 16;

/** After a stall the number goes on from where it was instead of leaping. */
const LONGEST_FRAME = 0.1;
/** Cap visual delta so stalls never cause sudden orbital leaps. */
const LONGEST_VISUAL_FRAME = 0.05;

export function runCircle(
  ctx: Paint2D,
  look: CircleLook,
  steps: readonly LoadStep[],
  news: (what: CircleNews) => void,
): (order: Exclude<CircleOrder, { type: 'start' }>) => void {
  let now = look;
  const progress = createLoadProgress(steps);
  const painter = createCirclePainter(ctx, () => now);
  let displayed = -1;
  let completedAt = -1;
  let last = performance.now();
  let time = 0;
  let opened = -1;
  let told = false;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const next = (): void => {
    if (stopped) return;
    frame = requestAnimationFrame(tick);
    timer = setTimeout(tick, SLOWEST_TICK_MS);
  };
  const halt = (): void => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };

  const tick = (): void => {
    halt();
    if (stopped) return;
    const at = performance.now();
    const dt = Math.max(0, Math.min(LONGEST_FRAME, (at - last) / 1000));
    const visualDt = Math.min(LONGEST_VISUAL_FRAME, dt);
    last = at;
    time += visualDt;
    if (opened >= 0) opened += dt;
    const percent = progress.advance(dt);
    painter.draw(ctx.canvas.width, ctx.canvas.height, {
      time,
      percent,
      open: opened < 0 ? 0 : opened / OPEN_SECONDS,
    });
    const whole = Math.floor(Math.min(100, percent + 0.1));
    if (displayed !== whole) {
      displayed = whole;
      news(whole);
    }
    // Give the browser several frames to present the completed canvas before opening.
    if (progress.full && completedAt < 0) completedAt = at;
    if (progress.full && !told && at - completedAt >= 150) {
      told = true;
      news('full');
    }
    if (opened >= OPEN_SECONDS) {
      news('gone');
      return;
    }
    next();
  };
  next();

  return (order) => {
    switch (order.type) {
      case 'size':
        ctx.canvas.width = order.width;
        ctx.canvas.height = order.height;
        break;
      case 'calm':
        now = { ...now, calm: order.calm };
        break;
      case 'begin':
        progress.begin(order.id);
        break;
      case 'part':
        progress.part(order.done);
        break;
      case 'finish':
        progress.finish();
        break;
      case 'open':
        if (opened < 0) opened = 0;
        break;
      case 'stop':
        stopped = true;
        halt();
        break;
    }
  };
}
