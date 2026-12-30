'use client';

// The staff area's frame. The sidebar is kept short on purpose: closely
// related pages share one entry and switch with tabs at the top of the page
// (Mentors / Photos, Forms / Partner schools, My hours / To approve).
// Counts of what's waiting show on the entry they belong to.

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { ROLE_LABELS, type Permission, type StaffOverview } from '@/lib/types';
import { AdminGuard } from './admin-guard';
import { AgreementReminder } from '../policies/agreement-cards';
import { sidesOf, useAuth } from '../account/auth-provider';
import { Icon } from '../public/marketing';
import { DashboardShell, PageTabs, type ShellLink } from './dashboard-shell';
import { useBadges } from './use-badges';

/** Contact messages aren't here: who sees those is chosen by an admin, so their count comes with the badges. */
type Waiting = Omit<NonNullable<StaffOverview['waiting']>, 'contact'>;

const CONTACT_HREF = '/admin/contact';

const WaitingContext = createContext<Waiting>({ photos: 0, hours: 0, reports: 0, toMatch: 0 });

/** Every staff section and the permissions that unlock it ('all' = every staff role). */
const SECTIONS: (ShellLink & { anyOf: Permission[] | 'all'; count?: keyof Waiting })[] = [
  { href: '/admin', label: 'Overview', icon: 'star', exact: true, anyOf: ['stats.view'] },
  { href: '/admin/announcements', label: 'Announcements', icon: 'megaphone', anyOf: 'all' },
  { href: '/admin/team-messages', label: 'Team messages', icon: 'users', anyOf: 'all' },
  { href: '/admin/calendar', label: 'My calendar', icon: 'calendar', anyOf: 'all' },
  { group: 'Program', href: '/admin/applications', also: ['/admin/matching'], label: 'Applications', icon: 'file', anyOf: ['applications.review'], count: 'toMatch' },
  { group: 'Program', href: '/admin/attendance', label: 'Attendance', icon: 'check', anyOf: ['applications.review'] },
  { group: 'Program', href: '/admin/mentors', also: ['/admin/photos'], label: 'Mentors', icon: 'music', anyOf: ['mentors.view', 'mentors.manage'], count: 'photos' },
  { group: 'Program', href: '/admin/messages', also: ['/admin/reports'], label: 'Messages & reports', icon: 'message', anyOf: ['messages.review'], count: 'reports' },
  { group: 'Program', href: CONTACT_HREF, label: 'Contact messages', icon: 'mail', anyOf: 'all' },
  { group: 'Program', href: '/admin/my-hours', also: ['/admin/hours'], label: 'Volunteer hours', icon: 'heart', anyOf: 'all', count: 'hours' },
  { group: 'Program', href: '/admin/resources', label: 'Resources', icon: 'book', anyOf: ['resources.manage'] },
  { group: 'Site & settings', href: '/admin/forms', also: ['/admin/schools'], label: 'Forms', icon: 'file', anyOf: ['forms.manage'] },
  { group: 'Site & settings', href: '/admin/home-video', label: 'Home page video', icon: 'play', anyOf: ['homeVideo.manage'] },
  { group: 'Site & settings', href: '/admin/team', label: 'Team page', icon: 'users', anyOf: ['team.manage'] },
  { group: 'Site & settings', href: '/admin/people', label: 'People & roles', icon: 'shield', anyOf: ['users.view'] },
  { group: 'Site & settings', href: '/admin/access', label: 'Privacy & access', icon: 'shield', anyOf: ['access.manage'] },
  { group: 'Site & settings', href: '/admin/testing', label: 'Test mode', icon: 'code', anyOf: ['testing.use'] },
];

/** Which counts each role can act on, so nobody sees a badge for work they can't do. */
const COUNT_PERMISSION: Record<keyof Waiting, Permission> = {
  toMatch: 'applications.review',
  photos: 'mentors.manage',
  reports: 'messages.review',
  hours: 'hours.approve',
};

function StaffFrame({ children }: { children: ReactNode }) {
  const { user, can } = useAuth();
  const pathname = usePathname();
  const [waiting, setWaiting] = useState<Waiting>({ photos: 0, hours: 0, reports: 0, toMatch: 0 });
  const badges = useBadges(user?.id ?? null, pathname);
  const teamUnread = badges.team;
  const unseenAnnouncements = badges.announcements;
  const newContact = badges.contact ?? 0;

  // The "waiting" counts (to match, photos, reports, hours) come from the staff
  // overview, which adds up a lot. Checked when the page changes, but at most
  // once a minute, and only while the tab is visible.
  const lastOverview = useRef(0);
  useEffect(() => {
    if (!can('stats.view') || document.visibilityState !== 'visible') return;
    if (Date.now() - lastOverview.current < 60_000) return;
    lastOverview.current = Date.now();
    api
      .get<{ data: StaffOverview }>('/staff/overview')
      .then((body) => body.data.waiting && setWaiting(body.data.waiting))
      .catch(() => undefined);
  }, [can, pathname]);

  const links: ShellLink[] = SECTIONS.filter(
    (section) =>
      (section.anyOf === 'all' || section.anyOf.some((permission) => can(permission))) &&
      // Only for the people an admin chose (the API leaves the count out for everyone else).
      (section.href !== CONTACT_HREF || typeof badges.contact === 'number'),
  ).map(({ count, ...link }) => ({
    ...link,
    badge:
      link.href === '/admin/team-messages'
        ? teamUnread
        : link.href === '/admin/announcements'
          ? unseenAnnouncements
          : link.href === CONTACT_HREF
            ? newContact
            : count && can(COUNT_PERMISSION[count])
            ? waiting[count]
            : undefined,
  }));
  // Volunteers who also mentor or take lessons reach their own dashboard from here.
  if (user && sidesOf(user).any) {
    links.push({ group: 'You', href: '/dashboard', label: 'My lessons & mentoring', icon: 'calendar' });
  }

  return (
    <WaitingContext.Provider value={waiting}>
      <DashboardShell
        title="Staff area"
        subtitle={user ? `${user.name} · ${ROLE_LABELS[user.role]}` : undefined}
        links={links}
      >
        <AgreementReminder className="mb-6" />
        {newContact > 0 && !pathname.startsWith(CONTACT_HREF) ? (
          <Link
            href={CONTACT_HREF}
            className="mb-6 flex items-center gap-3 rounded-xl bg-gold/25 px-4 py-3 text-sm font-medium text-navy hover:bg-gold/35"
          >
            <Icon name="mail" className="size-4 shrink-0" />
            <span className="flex-1">
              {newContact === 1 ? '1 new message' : `${newContact} new messages`} from the contact form
            </span>
            <span className="underline underline-offset-2">Read</span>
          </Link>
        ) : null}
        {children}
      </DashboardShell>
    </WaitingContext.Provider>
  );
}

export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <AdminGuard>
      <StaffFrame>{children}</StaffFrame>
    </AdminGuard>
  );
}

// --- Tabs for sections with more than one page ------------------------------------------

export function ApplicationTabs() {
  const waiting = useContext(WaitingContext);
  return (
    <PageTabs
      tabs={[
        { href: '/admin/applications', label: 'Applications' },
        { href: '/admin/matching', label: 'Matching', badge: waiting.toMatch },
      ]}
    />
  );
}

export function MentorTabs() {
  const { can } = useAuth();
  const waiting = useContext(WaitingContext);
  return (
    <PageTabs
      tabs={[
        { href: '/admin/mentors', label: 'Mentor pages' },
        ...(can('mentors.manage') ? [{ href: '/admin/photos', label: 'Photos to approve', badge: waiting.photos }] : []),
      ]}
    />
  );
}

export function MessageTabs() {
  return (
    <PageTabs
      tabs={[
        { href: '/admin/messages', label: 'Conversations' },
        { href: '/admin/reports', label: 'Reports' },
      ]}
    />
  );
}

export function FormTabs() {
  return (
    <PageTabs
      tabs={[
        { href: '/admin/forms', label: 'Application forms' },
        { href: '/admin/schools', label: 'Partner schools' },
      ]}
    />
  );
}

export function HoursTabs() {
  const { can } = useAuth();
  const waiting = useContext(WaitingContext);
  return (
    <PageTabs
      tabs={[
        { href: '/admin/my-hours', label: 'My hours' },
        ...(can('hours.approve') ? [{ href: '/admin/hours', label: 'To approve', badge: waiting.hours }] : []),
      ]}
    />
  );
}
