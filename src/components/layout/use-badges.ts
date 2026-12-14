'use client';

// The numbers on the sidebar (unread messages, unread team messages, new
// announcements, new contact messages), from one small request (`GET /me/badges`) shared by every
// part of the page that shows them.
//
// To keep requests down it checks:
//   - when the page changes, but at most every 20 seconds
//   - every minute while the tab is visible, never in a background tab
//   - straight away when someone comes back to the tab
//   - straight away after reading or sending something (the *_CHANGED events)

import { useEffect, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';
import { MESSAGES_CHANGED } from '../messages/messages';
import { TEAM_MESSAGES_CHANGED } from '../messages/team-messages';
import { ANNOUNCEMENTS_CHANGED } from '../messages/announcements';

export interface Badges {
  messages: number;
  team: number;
  announcements: number;
  /** New messages from the contact form, or null if this person isn't shown them. */
  contact: number | null;
}

const EMPTY: Badges = { messages: 0, team: 0, announcements: 0, contact: null };
const MIN_GAP_MS = 20_000;
const POLL_MS = 60_000;

let badges: Badges = EMPTY;
let lastChecked = 0;
/** Whose counts these are, so another account signing in on the same tab starts fresh. */
let owner: string | null = null;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Ask the API again, unless it was asked a moment ago (`force` skips that). */
export function refreshBadges(force = false): Promise<void> {
  if (inFlight) return inFlight;
  if (!force && Date.now() - lastChecked < MIN_GAP_MS) return Promise.resolve();
  lastChecked = Date.now();
  inFlight = api
    .get<{ data: Badges }>('/me/badges')
    .then((body) => {
      badges = body.data;
      listeners.forEach((listener) => listener());
    })
    .catch(() => undefined)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Forget the counts, e.g. on signing out, so the next account starts fresh. */
export function resetBadges() {
  badges = EMPTY;
  lastChecked = 0;
  listeners.forEach((listener) => listener());
}

/** `userId` is the signed-in account, or null to show nothing. */
export function useBadges(userId: string | null, pathname: string): Badges {
  const enabled = Boolean(userId);
  const current = useSyncExternalStore(subscribe, () => badges, () => EMPTY);

  useEffect(() => {
    if (userId && owner !== userId) {
      owner = userId;
      resetBadges();
      void refreshBadges(true);
    }
  }, [userId]);

  // Page changes: check, unless it was checked in the last 20 seconds.
  useEffect(() => {
    if (enabled) void refreshBadges();
  }, [enabled, pathname]);

  useEffect(() => {
    if (!enabled) return;
    const visible = () => document.visibilityState === 'visible';
    const timer = setInterval(() => {
      if (visible()) void refreshBadges(true);
    }, POLL_MS);
    const onVisible = () => {
      if (visible()) void refreshBadges();
    };
    const onChange = () => void refreshBadges(true);
    document.addEventListener('visibilitychange', onVisible);
    for (const name of [MESSAGES_CHANGED, TEAM_MESSAGES_CHANGED, ANNOUNCEMENTS_CHANGED]) {
      window.addEventListener(name, onChange);
    }
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      for (const name of [MESSAGES_CHANGED, TEAM_MESSAGES_CHANGED, ANNOUNCEMENTS_CHANGED]) {
        window.removeEventListener(name, onChange);
      }
    };
  }, [enabled]);

  return enabled ? current : EMPTY;
}
