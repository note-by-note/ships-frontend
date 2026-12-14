'use client';

// Messages from the contact page and the partner sign-up form. An admin
// chooses who sees this page under Privacy & access.

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/account/auth-provider';
import { DashboardHeading } from '@/components/layout/dashboard-shell';
import { PrivateGate } from '@/components/layout/private-gate';
import { refreshBadges } from '@/components/layout/use-badges';
import { Alert, Badge, Button, EmptyState, Spinner, cx } from '@/components/ui';
import { useConfirm } from '@/components/ui/confirm';
import { ApiError, api } from '@/lib/api';
import type { ContactMessage } from '@/lib/types';

export default function ContactMessagesPage() {
  const { can } = useAuth();
  return (
    <>
      <DashboardHeading
        title="Contact messages"
        description="What people send from the contact page and the partner form. They normally arrive in the team’s email too."
        actions={
          can('access.manage') ? (
            <Link
              href="/admin/access"
              className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium text-navy hover:bg-white"
            >
              Choose who sees these
            </Link>
          ) : null
        }
      />
      <PrivateGate area="contact">
        <Inbox />
      </PrivateGate>
    </>
  );
}

function Inbox() {
  const { can } = useAuth();
  const confirm = useConfirm();
  const [show, setShow] = useState<'open' | 'done'>('open');
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [counts, setCounts] = useState({ open: 0, done: 0 });
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);

  const load = useCallback(() => {
    api
      .get<{ data: ContactMessage[]; meta: { open: number; done: number } }>(`/contact?show=${show}`)
      .then((body) => {
        setMessages(body.data);
        setCounts(body.meta);
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.code === 'contact_access') setRefused(true);
        else setError(err instanceof ApiError ? err.message : 'We couldn’t load the messages.');
      });
  }, [show]);
  useEffect(load, [load]);

  function toggle(message: ContactMessage) {
    setOpenId(openId === message.id ? null : message.id);
    if (!message.isNew) return;
    setMessages((all) => all?.map((entry) => (entry.id === message.id ? { ...entry, isNew: false } : entry)) ?? null);
    api
      .post(`/contact/${message.id}/read`)
      .then(() => refreshBadges(true))
      .catch(() => undefined);
  }

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      load();
      void refreshBadges(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save.');
    }
  }

  async function remove(message: ContactMessage) {
    const yes = await confirm({
      title: 'Delete this message?',
      body: (
        <p>
          The message from {message.name} is removed from the staff area for everyone, and can’t be brought back. The
          email copy isn’t affected.
        </p>
      ),
      confirmLabel: 'Delete message',
      danger: true,
    });
    if (yes) void run(() => api.delete(`/contact/${message.id}`));
  }

  if (refused) {
    return (
      <EmptyState
        title="You don’t have access to contact messages"
        description="An admin chooses who sees them. Ask one if you need to."
      />
    );
  }

  const tabs = [
    ['open', 'To answer', counts.open],
    ['done', 'Done', counts.done],
  ] as const;

  return (
    <div className="max-w-3xl">
      <div className="mb-5 inline-flex rounded-full bg-white p-1 shadow-sm">
        {tabs.map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            aria-pressed={show === value}
            onClick={() => {
              if (show === value) return;
              setMessages(null);
              setShow(value);
            }}
            className={cx(
              'rounded-full px-4 py-1.5 text-sm font-semibold',
              show === value ? 'bg-navy text-cream' : 'text-navy/70 hover:text-navy',
            )}
          >
            {label}
            {count ? ` (${count})` : ''}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {!messages && !error ? <Spinner label="Loading messages" /> : null}
      {messages && !messages.length ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-ink-soft shadow-sm">
          {show === 'open' ? 'Nothing to answer right now.' : 'Nothing marked as done yet.'}
        </p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {(messages ?? []).map((message) => (
          <li key={message.id} className="rounded-2xl bg-white shadow-sm">
            <button
              type="button"
              aria-expanded={openId === message.id}
              onClick={() => toggle(message)}
              className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-4 text-left"
            >
              <span className={cx('text-navy', message.isNew ? 'font-bold' : 'font-medium')}>{message.name}</span>
              {message.isNew ? <Badge tone="accent">New</Badge> : null}
              {message.partner ? <Badge tone="warn">Partner</Badge> : null}
              <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">
                {message.partner ? message.partner.organization : message.topic || 'No topic'}
              </span>
              <span className="text-xs text-ink-faint">
                {new Date(message.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
              </span>
            </button>
            {openId === message.id ? (
              <div className="border-t border-line p-4">
                <Details message={message} />
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`mailto:${message.email}?subject=${encodeURIComponent('Your message to Note by Note')}`}
                    className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-sm font-medium text-white hover:bg-accent-hover pointer-coarse:h-10"
                  >
                    Reply by email
                  </a>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => run(() => api.patch(`/contact/${message.id}`, { done: !message.doneAt }))}
                  >
                    {message.doneAt ? 'Move back to “To answer”' : 'Mark as done'}
                  </Button>
                  {can('access.manage') ? (
                    <Button size="sm" variant="danger" onClick={() => remove(message)}>
                      Delete
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Details({ message }: { message: ContactMessage }) {
  const { partner } = message;
  return (
    <>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <Row label="Email">
          <a href={`mailto:${message.email}`} className="break-all underline underline-offset-2">
            {message.email}
          </a>
        </Row>
        {message.topic ? <Row label="About">{message.topic}</Row> : null}
        {partner ? (
          <>
            <Row label="Organization">{[partner.organization, partner.kind].filter(Boolean).join(' · ')}</Row>
            {partner.role ? <Row label="Their role">{partner.role}</Row> : null}
            {partner.place ? <Row label="Where">{partner.place}</Row> : null}
            <Row label="Interested in">{partner.ways.join('; ') || 'Not sure yet'}</Row>
          </>
        ) : null}
      </dl>
      {message.message ? (
        <p className="mt-4 rounded-xl bg-paper p-4 text-sm break-words whitespace-pre-wrap">{message.message}</p>
      ) : null}
      {message.doneAt ? (
        <p className="mt-3 text-xs text-ink-faint">
          Marked as done by {message.doneByName} on{' '}
          {new Date(message.doneAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}.
        </p>
      ) : null}
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-faint">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </>
  );
}
