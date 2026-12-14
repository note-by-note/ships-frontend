'use client';

import Link from 'next/link';
import { use, useCallback, useEffect, useState } from 'react';
import { RequirePermission } from '@/components/layout/admin-guard';
import { useAuth } from '@/components/account/auth-provider';
import { DashboardHeading, Panel } from '@/components/layout/dashboard-shell';
import { MentorProfileForm } from '@/components/dashboard/mentor-profile-form';
import { ChangeMentorDialog, EndLessonsDialog, lessonText, type PairingSummary } from '@/components/staff/pairing-dialogs';
import { RemoveMentorDialog } from '@/components/staff/remove-mentor';
import { Alert, Badge, Button, Spinner } from '@/components/ui';
import { useConfirm } from '@/components/ui/confirm';
import { TextInput } from '@/components/ui/fields';
import { ApiError, api } from '@/lib/api';
import type { MentorProfile } from '@/lib/types';

export default function EditMentorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAuth();
  const [mentor, setMentor] = useState<MentorProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const confirm = useConfirm();

  const load = useCallback(() => {
    api
      .get<{ data: MentorProfile }>(`/staff/mentors/${id}`)
      .then((body) => setMentor(body.data))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'We could not load this profile.'));
  }, [id]);

  useEffect(load, [load]);

  const manages = can('mentors.manage');
  const editable = manages && !mentor?.removal;

  return (
    <RequirePermission anyOf={['mentors.view', 'mentors.manage']}>
      <Link href="/admin/mentors" className="mb-4 inline-block text-sm text-navy/70 hover:underline">
        ← All mentors
      </Link>

      {error ? <Alert>{error}</Alert> : null}
      {notice ? (
        <div className="mb-4">
          <Alert tone="ok">{notice}</Alert>
        </div>
      ) : null}
      {!mentor && !error ? <Spinner /> : null}

      {mentor ? (
        <>
          <DashboardHeading
            title={mentor.name}
            description={
              <span className="flex flex-wrap gap-1.5">
                {mentor.removal ? (
                  <Badge tone="danger">Removed</Badge>
                ) : (
                  <Badge tone={mentor.published ? 'ok' : 'neutral'}>{mentor.published ? 'Published' : 'Hidden'}</Badge>
                )}
                {mentor.verified ? <Badge tone="accent">Verified</Badge> : null}
                {mentor.isTest ? <Badge tone="warn">Test profile</Badge> : null}
              </span>
            }
            actions={
              <Link
                href={`/find-a-mentor/${mentor.slug}`}
                className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium text-navy hover:bg-white"
              >
                View page
              </Link>
            }
          />

          {mentor.removal ? (
            <RemovedNotice
              mentor={mentor}
              canRestore={manages}
              onRestored={(message) => {
                setNotice(message);
                load();
              }}
            />
          ) : null}

          {mentor.students && !mentor.removal ? (
            <StudentsPanel
              mentor={mentor}
              canChange={can('applications.review')}
              onChanged={(message) => {
                setNotice(message);
                load();
                window.scrollTo({ top: 0 });
              }}
            />
          ) : null}

          <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
            <Panel title={editable ? 'Profile' : 'Profile (read only)'}>
              {editable ? (
                <MentorProfileForm
                  key={mentor.id}
                  profile={mentor}
                  staff
                  onSave={async (values) => {
                    if (values.published && !mentor.published) {
                      const yes = await confirm({
                        title: `Publish ${mentor.name}’s page?`,
                        body: <p>It shows on Find a Mentor for everyone, and students can ask for them. Check their screening is done first.</p>,
                        confirmLabel: 'Publish page',
                      });
                      if (!yes) throw new ApiError(0, 'Nothing was saved.');
                    }
                    const body = await api.patch<{ data: MentorProfile }>(`/mentors/${mentor.id}`, values);
                    const { account, students, pendingRequests, removal } = mentor;
                    setMentor({ ...body.data, account, students, pendingRequests, removal });
                  }}
                />
              ) : (
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-ink-faint">Instruments</dt><dd>{mentor.instruments.join(', ')}</dd></div>
                  <div><dt className="text-ink-faint">Languages</dt><dd>{mentor.languages.join(', ')}</dd></div>
                  <div><dt className="text-ink-faint">Levels</dt><dd>{mentor.experienceLevels.join(', ') || 'Not set'}</dd></div>
                  <div><dt className="text-ink-faint">Ages</dt><dd>{mentor.ageGroups.join(', ') || 'Not set'}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-ink-faint">Short bio</dt><dd>{mentor.shortBio || 'Not set'}</dd></div>
                </dl>
              )}
            </Panel>

            <div className="flex h-max flex-col gap-6">
              <AccountLink mentor={mentor} editable={editable} onChange={(account) => setMentor({ ...mentor, account })} />
              {editable ? (
                <RemovePanel
                  mentor={mentor}
                  onRemoved={() => {
                    setNotice(`${mentor.name} was removed.`);
                    load();
                  }}
                />
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </RequirePermission>
  );
}

/** Who this mentor is matched with, and the way to move or end each match. */
function StudentsPanel({
  mentor,
  canChange,
  onChanged,
}: {
  mentor: MentorProfile;
  canChange: boolean;
  onChanged: (message: string) => void;
}) {
  const [open, setOpen] = useState<{ what: 'change' | 'end'; pairing: PairingSummary } | null>(null);
  const students = mentor.students ?? [];
  const dialog = open && {
    pairing: open.pairing,
    onClose: () => setOpen(null),
    onDone: (message: string) => {
      setOpen(null);
      onChanged(message);
    },
  };

  return (
    <Panel title={students.length ? `Matched with (${students.length})` : 'Matched with'} className="mb-6">
      {!students.length ? <p className="text-sm text-ink-soft">No students right now.</p> : null}
      <ul className="divide-y divide-line">
        {students.map((student) => {
          const pairing = {
            pairingId: student.pairingId,
            student: student.name,
            mentor: mentor.name,
            instrument: student.instrument,
          };
          return (
            <li key={student.pairingId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
              <div>
                <p className="font-semibold text-navy">{student.name}</p>
                <p className="text-ink-soft">
                  {student.instrument} · {lessonText(student.lesson)} · since{' '}
                  {new Date(student.since).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                </p>
              </div>
              {canChange ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setOpen({ what: 'change', pairing })}>
                    Change mentor
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setOpen({ what: 'end', pairing })}>
                    End lessons
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {mentor.pendingRequests ? (
        <p className="mt-3 text-xs text-warn">
          {mentor.pendingRequests} request{mentor.pendingRequests === 1 ? ' is' : 's are'} waiting for their answer.
        </p>
      ) : null}
      {dialog && open.what === 'change' ? <ChangeMentorDialog {...dialog} /> : null}
      {dialog && open.what === 'end' ? <EndLessonsDialog {...dialog} /> : null}
    </Panel>
  );
}

function RemovePanel({ mentor, onRemoved }: { mentor: MentorProfile; onRemoved: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Panel title="Remove this mentor">
      <p className="text-sm text-ink-soft">
        For when someone stops mentoring, or shouldn’t be. Their lessons end and their page is hidden. Just need a break?
        Untick “Accepting students” instead.
      </p>
      <Button variant="danger" size="sm" className="mt-3" onClick={() => setOpen(true)}>
        Remove mentor
      </Button>
      {open ? (
        <RemoveMentorDialog
          mentor={mentor}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            onRemoved();
          }}
        />
      ) : null}
    </Panel>
  );
}

function RemovedNotice({
  mentor,
  canRestore,
  onRestored,
}: {
  mentor: MentorProfile;
  canRestore: boolean;
  onRestored: (message: string) => void;
}) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { removal } = mentor;
  if (!removal) return null;

  async function restore() {
    const yes = await confirm({
      title: `Bring ${mentor.name} back?`,
      body: (
        <p>
          {removal?.account ? `${removal.account.name}’s account is linked to this page again, and turned back on if it was turned off. ` : ''}
          Their page stays hidden until you publish it, and old lessons don’t restart.
        </p>
      ),
      confirmLabel: 'Bring back',
    });
    if (!yes) return;
    setBusy(true);
    setError(null);
    try {
      const body = await api.post<{ data: { account: MentorProfile['account'] } }>(`/staff/mentors/${mentor.id}/restore`);
      onRestored(
        body.data.account
          ? `${mentor.name} is back and linked to ${body.data.account.email}. Publish their page when they’re ready.`
          : `${mentor.name} is back. Link their account, then publish their page when they’re ready.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-xl bg-danger-soft p-4 text-sm text-ink">
      <p className="font-semibold text-danger">
        Removed on {new Date(removal.at).toLocaleDateString(undefined, { dateStyle: 'medium' })} by {removal.byName}
      </p>
      {removal.reason ? <p className="mt-1">Reason: {removal.reason}</p> : null}
      {canRestore ? (
        <Button variant="secondary" size="sm" className="mt-3" disabled={busy} onClick={restore}>
          {busy ? 'Bringing back…' : 'Bring back'}
        </Button>
      ) : null}
      {error ? <p className="mt-2 text-danger">{error}</p> : null}
    </div>
  );
}

function AccountLink({
  mentor,
  editable,
  onChange,
}: {
  mentor: MentorProfile;
  editable: boolean;
  onChange: (account: MentorProfile['account']) => void;
}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();

  async function unlink() {
    const yes = await confirm({
      title: `Unlink ${mentor.account?.name ?? 'this account'}?`,
      body: (
        <p>
          They can’t open this mentor page, their students or their messages until it’s linked again. Their students still
          have their lessons. To end the lessons too, remove the mentor instead.
        </p>
      ),
      confirmLabel: 'Unlink account',
      danger: true,
    });
    if (yes) void link(null);
  }

  async function link(accountEmail: string | null) {
    setBusy(true);
    setError(null);
    try {
      const body = await api.post<{ data: MentorProfile }>(`/staff/mentors/${mentor.id}/link`, { accountEmail });
      onChange(body.data.account ?? null);
      setEmail('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Linked account">
      {mentor.account ? (
        <div className="flex flex-col gap-3 text-sm">
          <p>
            <strong>{mentor.account.name}</strong>
            <br />
            <span className="text-ink-soft">{mentor.account.email}</span>
          </p>
          <p className="text-xs text-ink-faint">They can edit this profile and see its match requests from their dashboard.</p>
          {editable ? (
            <Button variant="secondary" size="sm" disabled={busy} onClick={unlink}>
              Unlink
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-ink-soft">Not linked yet. Nobody can edit this profile except staff.</p>
          <p className="text-xs text-ink-faint">
            A volunteer on the team can mentor too: link their account and they keep their team role. Only an admin can link
            a staff account.
          </p>
          {editable ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (email.trim()) void link(email.trim());
              }}
            >
              <TextInput
                type="email"
                aria-label="Account email"
                placeholder="their-email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={busy || !email.trim()}>
                Link account
              </Button>
              <p className="text-xs text-ink-faint">They must have registered first. Linking makes them a mentor account.</p>
            </form>
          ) : null}
        </div>
      )}
      {error ? <div className="mt-3"><Alert>{error}</Alert></div> : null}
    </Panel>
  );
}
