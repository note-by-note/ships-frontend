'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { useAuth } from './auth-provider';
import { SignUpAgreement } from '../policies/conduct-acceptance';
import { Alert, Button, Card, cx } from '../ui';
import { Field, TextInput } from '../ui/fields';

type SignUpRole = 'student' | 'parent';

const ROLES: { value: SignUpRole; label: string; help: string }[] = [
  { value: 'student', label: 'A student', help: 'To take lessons. Parents of young children can sign up here for them too.' },
  {
    value: 'parent',
    label: 'A parent or guardian',
    help: 'To follow your child’s lesson times, attendance and homework. Your child has their own account.',
  },
];

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  // /register?as=parent starts on the parent choice.
  const [role, setRole] = useState<SignUpRole>(useSearchParams().get('as') === 'parent' ? 'parent' : 'student');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      await register({ name, email, password, role, acceptAgreements: agreed });
      // Parents connect their child next; students go on to apply.
      router.replace(role === 'parent' ? '/parent/link' : '/apply');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <Card className="p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Create an account</h1>
      <p className="mt-1.5 text-sm text-ink-soft">
        Already have one?{' '}
        <Link href="/login" className="font-medium text-accent underline underline-offset-2">
          Sign in
        </Link>
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {error ? <Alert>{error}</Alert> : null}

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">I’m signing up as</legend>
          <div className="flex flex-col gap-2">
            {ROLES.map((option) => (
              <label
                key={option.value}
                className={cx(
                  'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors',
                  role === option.value ? 'border-navy bg-paper' : 'border-line hover:border-line-strong',
                )}
              >
                <input
                  type="radio"
                  name="sign-up-role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => setRole(option.value)}
                  className="mt-1 size-4 accent-navy"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">{option.label}</span>
                  <span className="block text-xs text-ink-soft">{option.help}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            Want to teach?{' '}
            <Link href="/apply" className="font-medium text-accent underline underline-offset-2">
              Apply as a mentor
            </Link>
            .
          </p>
        </fieldset>

        <Field label="Your name" required>
          {({ id }) => (
            <TextInput id={id} autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>

        <Field label="Email address" required>
          {({ id }) => (
            <TextInput
              id={id}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>

        <Field label="Password" required help="At least 10 characters.">
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              type="password"
              autoComplete="new-password"
              aria-describedby={describedBy}
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        <SignUpAgreement checked={agreed} onChange={setAgreed} />

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? 'Creating…' : 'Create account'}
        </Button>
      </form>
    </Card>
  );
}
