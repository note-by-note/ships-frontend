// Checking an open conversation for new messages without wasting requests:
// every few seconds while messages are arriving, slowing down when it's
// quiet, paused while the tab is in the background, and straight back to
// quick when someone returns to the tab.

export interface AdaptivePollOptions {
  /** How often to check while things are happening. */
  fast?: number;
  /** The slowest it gets when nothing changes. */
  slow?: number;
}

/**
 * Start checking. `check` returns something that changes when there's news
 * (for example the newest message's id). Returns a function that stops it.
 */
export function adaptivePoll(
  check: () => Promise<string | null | undefined>,
  { fast = 8_000, slow = 30_000 }: AdaptivePollOptions = {},
): () => void {
  let delay = fast;
  let last: string | null | undefined;
  let first = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let stopped = false;

  const schedule = () => {
    if (!stopped) timer = setTimeout(tick, delay);
  };

  const tick = async () => {
    if (stopped || running) return;
    if (document.visibilityState !== 'visible') {
      // Wait for the tab to come back (see onVisible) instead of checking.
      timer = undefined;
      return;
    }
    running = true;
    try {
      const signature = await check();
      if (first || signature !== last) {
        delay = first ? delay : fast;
        last = signature;
        first = false;
      } else {
        delay = Math.min(slow, Math.round(delay * 1.5));
      }
    } finally {
      running = false;
      schedule();
    }
  };

  const onVisible = () => {
    if (document.visibilityState !== 'visible' || stopped) return;
    if (timer) clearTimeout(timer);
    delay = fast;
    void tick();
  };

  document.addEventListener('visibilitychange', onVisible);
  schedule();

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
