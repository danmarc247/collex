/**
 * One tab plays a character. The first tab holds a lock on the slot until it closes; a second one waits in
 * line and must not save meanwhile. Browsers without locks still have the revision check of `slotWriter`.
 */

export interface SlotLocks {
  /** Runs `use` once the lock is free, and holds it until that promise settles. */
  request(name: string, use: () => Promise<unknown>): Promise<unknown>;
}

export interface SlotClaim {
  /** Another tab plays this character. */
  blocked(): boolean;
  /** Releases any held Web Lock, cancels the grace timer, and silences late callbacks. */
  dispose(): void;
}

/** A page that is being reloaded still holds its lock for a moment. */
export const CLAIM_GRACE_MS = 1500;

const browserLocks = (): SlotLocks | undefined =>
  typeof navigator === 'undefined' ? undefined : (navigator.locks as SlotLocks | undefined);

/** `onChange` tells when the slot turns out to be taken, and when it becomes free after that. */
export function claimSlot(
  slotIndex: number,
  onChange: (blocked: boolean) => void,
  locks: SlotLocks | undefined = browserLocks(),
): SlotClaim {
  let blocked = false;
  let disposed = false;
  let releaseLock: (() => void) | undefined;
  if (!locks) return { blocked: () => false, dispose() {} };
  const timer = setTimeout(() => {
    if (disposed) return;
    blocked = true;
    onChange(true);
  }, CLAIM_GRACE_MS);
  const free = () => {
    clearTimeout(timer);
    if (disposed || !blocked) return;
    blocked = false;
    onChange(false);
  };
  const held = async () => {
    free();
    if (disposed) return;
    // Held until dispose() is called or the browser closes the page.
    await new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
  };
  // A browser that refuses locks must not keep the player from saving.
  try {
    locks.request(`collex:slot:${slotIndex}`, held).catch(free);
  } catch {
    free();
  }
  return {
    blocked: () => blocked,
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(timer);
      blocked = false;
      releaseLock?.();
      releaseLock = undefined;
    },
  };
}
