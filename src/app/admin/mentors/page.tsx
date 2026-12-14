'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RequirePermission } from '@/components/layout/admin-guard';
import { useAuth } from '@/components/account/auth-provider';
import { DashboardHeading } from '@/components/layout/dashboard-shell';
import { MentorTabs } from '@/components/layout/staff-shell';
import { lessonText } from '@/components/staff/pairing-dialogs';
import { Badge, ButtonLink, Card, EmptyState, Spinner } from '@/components/ui';
import { TextInput } from '@/components/ui/fields';
import { api } from '@/lib/api';
import type { MentorListing } from '@/lib/types';

export default function StaffMentorsPage() {
  const { can } = useAuth();
  const [mentors, setMentors] = useState<MentorListing[] | null>(null);
  const [query, setQuery] = useState('');
  const [includeTest, setIncludeTest] = useState(false);
  const [removed, setRemoved] = useState(false);
  // Admin and tech see who each mentor is matched with; other teams only read profiles.
  const manages = can('mentors.manage');

  useEffect(() => {
    const params = new URLSearchParams();
    if (includeTest) params.set('includeTest', '1');
    if (removed) params.set('removed', '1');
    api
      .get<{ data: MentorListing[] }>(`/staff/mentors?${params.toString()}`)
      .then((body) => setMentors(body.data))
      .catch(() => setMentors([]));
  }, [includeTest, removed]);

  const visible = (mentors ?? []).filter((mentor) =>
    [mentor.name, ...mentor.instruments, mentor.account?.email ?? '', ...(mentor.students ?? []).map((student) => student.name)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <RequirePermission anyOf={['mentors.view', 'mentors.manage']}>
      <MentorTabs />
      <DashboardHeading
        title="Mentors"
        description="Every mentor profile, including unpublished ones. A profile becomes someone’s once it’s linked to their account."
        actions={can('mentors.manage') ? <ButtonLink href="/admin/mentors/new">Add a mentor</ButtonLink> : null}
      />

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <TextInput
          type="search"
          aria-label="Search mentors"
          placeholder={manages ? 'Search by name, student, instrument or email' : 'Search by name, instrument or email'}
          className="max-w-sm"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} className="size-4 accent-accent" />
          Show test profiles
        </label>
        {manages ? (
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={removed}
              onChange={(event) => {
                setMentors(null);
                setRemoved(event.target.checked);
              }}
              className="size-4 accent-accent"
            />
            Show removed mentors
          </label>
        ) : null}
      </div>

      {!mentors ? (
        <Spinner />
      ) : !visible.length ? (
        <EmptyState
          title={mentors.length ? 'No mentors match' : removed ? 'No removed mentors' : 'No mentor profiles yet'}
          description={manages && !removed && !mentors.length ? 'Add one with the button above.' : undefined}
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs tracking-wide text-ink-faint uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Mentor</th>
                <th scope="col" className="px-4 py-3 font-medium">Instruments</th>
                {manages ? <th scope="col" className="px-4 py-3 font-medium">Matched with</th> : null}
                <th scope="col" className="px-4 py-3 font-medium">Account</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((mentor) => (
                <tr key={mentor.id} className="align-top hover:bg-paper">
                  <td className="px-4 py-3">
                    <Link href={`/admin/mentors/${mentor.id}`} className="font-medium text-ink underline-offset-2 hover:underline">
                      {mentor.name}
                    </Link>
                    {mentor.isTest ? <Badge tone="warn" className="ml-2">Test</Badge> : null}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{mentor.instruments.join(', ')}</td>
                  {manages ? (
                    <td className="px-4 py-3">
                      <Students mentor={mentor} />
                    </td>
                  ) : null}
                  <td className="px-4 py-3 text-ink-soft">
                    {mentor.account ? mentor.account.email : <span className="text-ink-faint">Not linked</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {mentor.removedAt ? (
                        <Badge tone="danger">
                          Removed {new Date(mentor.removedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </Badge>
                      ) : (
                        <>
                          <Badge tone={mentor.published ? 'ok' : 'neutral'}>{mentor.published ? 'Published' : 'Hidden'}</Badge>
                          {mentor.verified ? <Badge tone="accent">Verified</Badge> : null}
                          {!mentor.acceptingStudents ? <Badge tone="warn">Full</Badge> : null}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </RequirePermission>
  );
}

function Students({ mentor }: { mentor: MentorListing }) {
  const students = mentor.students ?? [];
  return (
    <>
      {students.length ? (
        <ul className="flex flex-col gap-1.5">
          {students.map((student) => (
            <li key={student.pairingId}>
              <span className="font-medium text-ink">{student.name}</span>
              <span className="block text-xs text-ink-soft">
                {student.instrument} · {lessonText(student.lesson)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-ink-faint">No students</span>
      )}
      {mentor.pendingRequests ? (
        <p className="mt-1 text-xs text-warn">
          {mentor.pendingRequests} request{mentor.pendingRequests === 1 ? '' : 's'} to answer
        </p>
      ) : null}
    </>
  );
}
