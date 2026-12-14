'use client';

// Settings → Parents and guardians, for students: who follows your lessons,
// and an invite code to give a parent so they can (one use, one week).
// Parents see lesson times, attendance and homework; never messages.

import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import { SITE } from '@/lib/site';
import type { LinkedParent } from '@/lib/types';
import { Panel } from '../layout/dashboard-shell';
import { Alert, Button } from '../ui';
import { useConfirm } from '../ui/confirm';

export function ParentsPanel() {
  const confirm = useConfirm();
  const [parents, setParents] = useState<LinkedParent[] | null>(null);
  const [canRemove, setCanRemove] = useState(false);
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    api
      .get<{ data: LinkedParent[]; meta: { canRemove: boolean } }>('/me/parents')
      .then((body) => {
        setParents(body.data);
        setCanRemove(body.meta.canRemove);
      })
      .catch(() => setParents([]));
  }, []);

  useEffect(load, [load]);

  async function makeInvite() {
    setBusy(true);
    setError(null);
    try {
      const body = await api.post<{ data: { code: string; expiresAt: string } }>('/me/parent-invite');
      setInvite(body.data);
      setCopied(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t make a code. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(parent: LinkedParent) {
    const yes = await confirm({
      title: `Remove ${parent.name}?`,
      body: <p>They’ll stop seeing your lessons. To connect again, they’ll need a new code from you.</p>,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!yes) return;
    try {
      await api.delete(`/me/parents/${parent.id}`);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
    }
  }

  const linkPage = `${SITE.url.replace(/\/$/, '')}/parent/link`;

  return (
    <Panel title="Parents and guardians">
      <p className="mb-4 text-sm text-ink-soft">
        A parent or guardian can follow your lessons with their own account. They see your lesson times, attendance and
        homework. They can’t see your messages.
      </p>
      {error ? <div className="mb-4"><Alert>{error}</Alert></div> : null}

      {parents?.length ? (
        <ul className="mb-5 flex flex-col gap-2">
          {parents.map((parent) => (
            <li key={parent.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper px-3 py-2 text-sm">
              <span>
                <strong className="text-navy">{parent.name}</strong>{' '}
                <span className="text-ink-soft">
                  {parent.email} · connected {new Date(parent.linkedAt).toLocaleDateString()}
                </span>
              </span>
              {canRemove ? (
                <button type="button" onClick={() => remove(parent)} className="text-xs font-semibold text-coral underline">
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : parents ? (
        <p className="mb-5 text-sm text-ink-soft">No parent accounts are connected.</p>
      ) : null}
      {parents?.length && !canRemove ? (
        <p className="-mt-3 mb-5 text-xs text-ink-faint">
          To remove a parent or guardian, contact the Note by Note team or use “Report a concern”.
        </p>
      ) : null}

      {invite ? (
        <div className="rounded-xl border border-gold bg-gold/15 p-4">
          <p className="text-sm text-navy">Give this code to your parent or guardian:</p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-[0.2em] text-navy">{invite.code}</p>
          <p className="mt-2 text-sm text-ink-soft">
            They go to <strong className="break-all text-navy">{linkPage}</strong>, make a parent account (or sign in), and
            type the code. It works once, until {new Date(invite.expiresAt).toLocaleDateString()}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${invite.code}\n${linkPage}`);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? 'Copied' : 'Copy code and link'}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={makeInvite}>
              Make a new code
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" disabled={busy} onClick={makeInvite}>
          {busy ? 'One moment…' : 'Invite a parent or guardian'}
        </Button>
      )}
    </Panel>
  );
}
