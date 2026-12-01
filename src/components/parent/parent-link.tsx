'use client';

// Connecting a child to a parent account, two ways:
//   - from the consent email: /parent/link?t=<consent link>, once consent is given
//   - with an invite code the child makes in their Settings
// Someone not signed in yet creates their parent account (or signs in) first,
// right here, then the link is made.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { useAuth } from '../account/auth-provider';
import { SignUpAgreement } from '../policies/conduct-acceptance';
import { Alert, Button, Card, cx } from '../ui';
import { Field, TextInput } from '../ui/fields';

const LINK_CLASS = 'font-medium text-accent underline underline-offset-2';

export function ParentLink() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  // Read once: the address is cleaned up below, and the token has to outlive that.
  const [consentToken] = useState(() => searchParams.get('t') ?? '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linked, setLinked] = useState<{ already: boolean } | null>(null);
  const triedConsent = useRef(false);

  // Keep the consent link out of the address bar and history.
  useEffect(() => {
    if (consentToken) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [consentToken]);

  async function link(body: { code?: string; consentToken?: string }) {
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ data: { alreadyLinked: boolean } }>('/parent/children/link', body);
      setLinked({ already: result.data.alreadyLinked });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Signed in as a parent with a consent link: connect straight away.
  useEffect(() => {
    if (user?.role !== 'parent' || !consentToken || triedConsent.current) return;
    triedConsent.current = true;
    void link({ consentToken });
  }, [user, consentToken]);

  if (!user) return <ParentSignUp fromConsent={Boolean(consentToken)} />;

  if (linked) {
    return (
      <Card className="p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{linked.already ? 'Already connected' : 'You’re connected'}</h1>
        <p className="mt-2 text-ink-soft">
          You can now see your child’s lesson times, attendance and homework. We’ve let them know their parent account is
          connected.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/parent" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy/90">
            See my children
          </Link>
          <button
            type="button"
            onClick={() => {
              setLinked(null);
              setCode('');
            }}
            className="rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-navy hover:bg-paper"
          >
            Add another child
          </button>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy">Add a child</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Connect your child’s Note by Note account to follow their lessons. You’ll see lesson times, attendance and
          homework. You won’t see their messages.
        </p>
      </div>

      {consentToken && busy ? <Alert tone="neutral">Connecting your child…</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}

      <Card className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-ink">With an invite code</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Your child makes a code in their dashboard under <strong>Settings → Parents and guardians</strong>. It works once,
          for a week.
        </p>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            void link({ code });
          }}
        >
          <div className="flex-1">
            <Field label="Invite code" required>
              {({ id }) => (
                <TextInput
                  id={id}
                  required
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={20}
                  placeholder="ABCD-2345"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  className="font-mono tracking-widest uppercase"
                />
              )}
            </Field>
          </div>
          <Button type="submit" disabled={busy || code.replace(/[\s-]/g, '').length < 8}>
            {busy ? 'Connecting…' : 'Connect'}
          </Button>
        </form>
      </Card>

      <Card className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-ink">From the consent email</h2>
        <p className="mt-1 text-sm text-ink-soft">
          If your child is under 18, we email the parent or guardian on their application a link to give consent. After
          giving consent, that page has a button to connect your parent account. It works for one parent account; anyone
          else can use an invite code.
        </p>
      </Card>
    </div>
  );
}

/** Making a parent account (or signing in to one), for someone not signed in. */
function ParentSignUp({ fromConsent }: { fromConsent: boolean }) {
  const { register, signIn } = useAuth();
  const [mode, setMode] = useState<'register' | 'signin'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'register') await register({ name, email, password, role: 'parent', acceptAgreements: agreed });
      else await signIn(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        {fromConsent ? 'Follow your child’s lessons' : 'Create a parent account'}
      </h1>
      <p className="mt-1.5 text-sm text-ink-soft">
        A free parent or guardian account shows your child’s lesson times, attendance and homework. It doesn’t show their
        messages.
      </p>

      <div className="mt-5 inline-flex rounded-lg border border-line-strong bg-paper p-1" role="tablist">
        {(['register', 'signin'] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={mode === option}
            onClick={() => {
              setMode(option);
              setError(null);
            }}
            className={cx(
              'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
              mode === option ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink',
            )}
          >
            {option === 'register' ? 'New here' : 'I have a parent account'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        {error ? <Alert>{error}</Alert> : null}
        {mode === 'register' ? (
          <Field label="Your name" required>
            {({ id }) => <TextInput id={id} autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
        ) : null}
        <Field label="Email address" required>
          {({ id }) => (
            <TextInput id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field label="Password" required help={mode === 'register' ? 'At least 10 characters.' : undefined}>
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              type="password"
              aria-describedby={describedBy}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'register' ? 10 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {mode === 'register' ? <SignUpAgreement checked={agreed} onChange={setAgreed} /> : null}
        {mode === 'signin' ? (
          <p className="-mt-1 text-sm">
            <Link href="/forgot-password" className={LINK_CLASS}>
              Forgot your password?
            </Link>
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? 'One moment…' : mode === 'register' ? 'Create parent account' : 'Sign in'}
        </Button>
      </form>
    </Card>
  );
}
