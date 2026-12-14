'use client';

// Asks for the private password before showing a private staff page. The
// password, and which pages ask for it, are set by an admin under Privacy &
// access. The API refuses these pages' data without it, so this is the front
// door rather than the lock.
//
// Entering it opens every private page for an hour in this tab. When the hour
// is up the page is covered again, keeping anything half-typed underneath.

import { useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, PRIVATE_CHANGED, api, getPrivatePass, setPrivatePass } from '@/lib/api';
import type { PrivateArea, PrivateStatus } from '@/lib/types';
import { Button, Spinner } from '../ui';
import { TextInput } from '../ui/fields';

export function PrivateGate({ area, children }: { area: PrivateArea; children: ReactNode }) {
  const [status, setStatus] = useState<PrivateStatus | null>(null);
  // Once open, the page stays mounted under the lock so typed text isn't lost.
  const [opened, setOpened] = useState(false);

  const check = useCallback(() => {
    api
      .get<{ data: PrivateStatus }>('/access/private')
      .then((body) => {
        setStatus(body.data);
        if (!body.data.locked.includes(area)) setOpened(true);
      })
      // Couldn't ask. The first time, show the page, which says itself if the
      // API refuses; after that, leave it as it was, covered or not.
      .catch(() => {
        setStatus((current) => current ?? { passwordSet: false, protected: [], locked: [], unlockedUntil: null });
      });
  }, [area]);

  useEffect(() => {
    check();
    const onChange = () => {
      // Locked: cover the page straight away rather than waiting for the API.
      if (!getPrivatePass()) {
        setStatus((current) => current && { ...current, locked: current.protected, unlockedUntil: null });
      }
      check();
    };
    window.addEventListener(PRIVATE_CHANGED, onChange);
    return () => window.removeEventListener(PRIVATE_CHANGED, onChange);
  }, [check]);

  // Cover the page as soon as the hour is up, even if nobody is clicking.
  const until = status?.unlockedUntil ?? null;
  useEffect(() => {
    if (!until) return;
    const timer = window.setTimeout(() => setPrivatePass(null), Math.max(0, new Date(until).getTime() - Date.now()));
    return () => window.clearTimeout(timer);
  }, [until]);

  if (!status) return <Spinner label="Checking access" />;
  const locked = status.locked.includes(area);

  return (
    <>
      {locked ? <UnlockForm /> : null}
      {opened || !locked ? (
        <div hidden={locked}>
          {until && status.protected.includes(area) ? (
            <p className="mb-4 flex flex-wrap items-center gap-x-2 text-xs text-ink-faint">
              Private pages are unlocked until{' '}
              {new Date(until).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}.
              <button
                type="button"
                onClick={() => setPrivatePass(null)}
                className="font-semibold text-navy underline underline-offset-2"
              >
                Lock now
              </button>
            </p>
          ) : null}
          {children}
        </div>
      ) : null}
    </>
  );
}

function UnlockForm() {
  const id = useId();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      const body = await api.post<{ data: { token: string; expiresAt: string } }>('/access/private/unlock', { password });
      setPrivatePass(body.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work. Please try again.');
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={unlock} className="max-w-md rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="font-display text-xl font-bold text-navy">This page is private</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Enter the private password to open it. This isn’t your own account password; an admin can tell you what it is.
      </p>
      <label htmlFor={id} className="mt-4 block text-sm font-medium text-ink">
        Private password
      </label>
      <TextInput
        id={id}
        type="password"
        // Not the account password, so the browser shouldn't offer or save that one.
        autoComplete="off"
        className="mt-1.5"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="mt-4" disabled={busy || !password}>
        {busy ? 'Opening…' : 'Open'}
      </Button>
      <p className="mt-3 text-xs text-ink-faint">Private pages stay open for an hour in this tab.</p>
    </form>
  );
}
