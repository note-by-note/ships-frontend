'use client';

// Admins only: who sees contact messages, and the password on private pages.

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { RequirePermission } from '@/components/layout/admin-guard';
import { DashboardHeading, Panel } from '@/components/layout/dashboard-shell';
import { Alert, Badge, Button, Spinner } from '@/components/ui';
import { useConfirm } from '@/components/ui/confirm';
import { Field, TextInput } from '@/components/ui/fields';
import { ApiError, api, setPrivatePass } from '@/lib/api';
import { ROLE_LABELS, STAFF_ROLES, type AccessSettings, type PrivateArea, type StaffRole } from '@/lib/types';

const AREAS: { value: PrivateArea; label: string; help: string }[] = [
  { value: 'reports', label: 'Reports', help: 'Concerns people raised, and who raised them.' },
  { value: 'messages', label: 'Mentor and student conversations', help: 'The staff view of their messages.' },
  {
    value: 'applications',
    label: 'Applications and matching',
    help: 'Answers, parents’ contact details, and changing a student’s mentor.',
  },
  { value: 'contact', label: 'Contact messages', help: 'What people send from the contact page.' },
  { value: 'people', label: 'People & roles', help: 'Everyone’s names and emails, and their roles.' },
];

export default function AccessPage() {
  const [settings, setSettings] = useState<AccessSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: AccessSettings }>('/access/settings')
      .then((body) => setSettings(body.data))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'We couldn’t load these settings.'));
  }, []);

  return (
    <RequirePermission anyOf={['access.manage']}>
      <DashboardHeading
        title="Privacy & access"
        description="Choose who sees contact messages, and put an extra password on the most private staff pages."
      />
      {error ? <Alert>{error}</Alert> : null}
      {!settings && !error ? <Spinner /> : null}
      {settings ? (
        <div className="flex max-w-3xl flex-col gap-6">
          <ContactAccess settings={settings} onSaved={setSettings} />
          <PrivatePassword settings={settings} onSaved={setSettings} />
        </div>
      ) : null}
    </RequirePermission>
  );
}

function Tick({
  checked,
  disabled,
  onChange,
  label,
  help,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
  label: ReactNode;
  help?: string;
}) {
  return (
    <label className={`flex items-start gap-3 text-sm ${disabled ? 'text-ink-faint' : 'text-ink'}`}>
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 accent-navy"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        {label}
        {help ? <span className="block text-ink-soft">{help}</span> : null}
      </span>
    </label>
  );
}

function toggled<T>(list: T[], value: T, on: boolean): T[] {
  return on ? [...list, value] : list.filter((entry) => entry !== value);
}

interface SectionProps {
  settings: AccessSettings;
  onSaved: (next: AccessSettings) => void;
}

function ContactAccess({ settings, onSaved }: SectionProps) {
  const [roles, setRoles] = useState<StaffRole[]>(settings.contact.roles);
  const [people, setPeople] = useState<string[]>(settings.contact.people);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const others = settings.staff.filter((person) => person.role !== 'admin');

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const body = await api.put<{ data: AccessSettings }>('/access/contact', { roles, people });
      onSaved(body.data);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Who sees contact messages">
      <p className="text-sm text-ink-soft">
        These people see messages from the contact page and the partner form, and get a notice in the staff area when a
        new one arrives.
      </p>
      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-navy">Whole teams</legend>
          <div className="flex flex-col gap-2">
            {STAFF_ROLES.map((role) => (
              <Tick
                key={role}
                label={role === 'admin' ? `${ROLE_LABELS[role]} (always)` : ROLE_LABELS[role]}
                checked={role === 'admin' || roles.includes(role)}
                disabled={role === 'admin'}
                onChange={(on) => {
                  setSaved(false);
                  setRoles(toggled(roles, role, on));
                }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-navy">Or just some people</legend>
          {!others.length ? (
            <p className="text-sm text-ink-faint">
              Nobody else is on a staff team yet. Give people a role in People &amp; roles.
            </p>
          ) : (
            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
              {others.map((person) => {
                const byTeam = roles.includes(person.role);
                return (
                  <Tick
                    key={person.id}
                    label={
                      <>
                        {person.name}{' '}
                        <span className="text-ink-faint">
                          ({ROLE_LABELS[person.role]}
                          {byTeam ? ', whole team' : ''})
                        </span>
                      </>
                    }
                    checked={byTeam || people.includes(person.id)}
                    disabled={byTeam}
                    onChange={(on) => {
                      setSaved(false);
                      setPeople(toggled(people, person.id, on));
                    }}
                  />
                );
              })}
            </div>
          )}
        </fieldset>
      </div>
      {error ? (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      <div className="mt-5 flex items-center gap-3">
        <Button onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        {saved ? (
          <p role="status" className="text-sm text-ok">
            Saved.
          </p>
        ) : null}
      </div>
    </Panel>
  );
}

function PrivatePassword({ settings, onSaved }: SectionProps) {
  const confirm = useConfirm();
  const current = settings.private;
  const [areas, setAreas] = useState<PrivateArea[]>(current.areas);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [mine, setMine] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function send(changes: Record<string, unknown>, done: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = await api.put<{
        data: AccessSettings;
        meta: { pass: { token: string; expiresAt: string } | null };
      }>('/access/private', { accountPassword: mine, ...changes });
      setPrivatePass(body.meta.pass);
      onSaved(body.data);
      setPassword('');
      setAgain('');
      setMine('');
      setNotice(done);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save.');
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (!current.passwordSet && !password) return setError('Choose a private password first.');
    if (password !== again) return setError('The two private passwords don’t match.');

    if (password && current.passwordSet) {
      const yes = await confirm({
        title: 'Change the private password?',
        body: (
          <p>
            The old one stops working straight away, and anyone with a private page open will need the new one. Remember
            to tell the team.
          </p>
        ),
        confirmLabel: 'Change password',
      });
      if (!yes) return;
    }
    const opening = AREAS.filter((area) => current.areas.includes(area.value) && !areas.includes(area.value));
    if (current.passwordSet && opening.length) {
      const yes = await confirm({
        title: 'Stop protecting some pages?',
        body: (
          <p>
            Anyone whose role allows it will open these without the private password:{' '}
            {opening.map((area) => area.label).join(', ')}.
          </p>
        ),
        confirmLabel: 'Stop protecting them',
        danger: true,
      });
      if (!yes) return;
    }
    await send(
      { areas, ...(password ? { newPassword: password } : {}) },
      password ? 'Saved. Share the private password with the people who need it.' : 'Saved.',
    );
  }

  async function turnOff() {
    const yes = await confirm({
      title: 'Turn off the private password?',
      body: <p>Private pages will open for anyone whose role allows it, with no extra password.</p>,
      confirmLabel: 'Turn it off',
      danger: true,
    });
    if (yes) void send({ turnOff: true }, 'The private password is off.');
  }

  return (
    <Panel
      title="Private password"
      action={<Badge tone={current.passwordSet ? 'ok' : 'warn'}>{current.passwordSet ? 'On' : 'Not set'}</Badge>}
    >
      <p className="text-sm text-ink-soft">
        One password for the team, asked for on top of signing in. It doesn’t give anyone more access: people still only
        see what their role allows. It’s asked for again after an hour.
      </p>
      {current.passwordSet && current.changedAt ? (
        <p className="mt-2 text-xs text-ink-faint">
          Last changed {new Date(current.changedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })} by{' '}
          {current.changedByName}.
        </p>
      ) : null}

      <form onSubmit={save} className="mt-5 flex flex-col gap-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-navy">Ask for it on</legend>
          <div className="flex flex-col gap-3">
            {AREAS.map((area) => (
              <Tick
                key={area.value}
                label={area.label}
                help={area.help}
                checked={areas.includes(area.value)}
                onChange={(on) => setAreas(toggled(areas, area.value, on))}
              />
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={current.passwordSet ? 'New private password' : 'Private password'}
            required={!current.passwordSet}
            help={current.passwordSet ? 'Leave empty to keep the one you have.' : 'At least 10 characters.'}
          >
            {({ id, describedBy }) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
          <Field label="Type it again" required={Boolean(password)} help="So there are no typos.">
            {({ id, describedBy }) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                type="password"
                autoComplete="new-password"
                value={again}
                onChange={(event) => setAgain(event.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="border-t border-line pt-5 sm:max-w-sm">
          <Field label="Your own account password" required help="To make sure it’s you. Needed for any change here.">
            {({ id, describedBy }) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                type="password"
                required
                autoComplete="current-password"
                value={mine}
                onChange={(event) => setMine(event.target.value)}
              />
            )}
          </Field>
        </div>
        {error ? <Alert>{error}</Alert> : null}
        {notice ? (
          <p role="status" className="text-sm text-ok">
            {notice}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || !mine}>
            {busy ? 'Saving…' : current.passwordSet ? 'Save changes' : 'Set password'}
          </Button>
          {current.passwordSet ? (
            <Button variant="danger" disabled={busy || !mine} onClick={turnOff}>
              Turn off
            </Button>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}
