'use client';

// The frame for parent and guardian accounts: their children's lessons,
// read-only, and a way to connect another child.
//
// "Add a child" (/parent/link) also opens for someone not signed in yet, so a
// parent arriving from the consent email can make their account right there.

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { accountHome, useAuth } from '../account/auth-provider';
import { DashboardShell, type ShellLink } from './dashboard-shell';
import { EmptyState, Spinner } from '../ui';

const LINKS: ShellLink[] = [
  { href: '/parent', label: 'My children', icon: 'home', exact: true },
  { href: '/parent/link', label: 'Add a child', icon: 'users' },
  { href: '/faq', label: 'Help', icon: 'help' },
];

export function ParentShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const linkPage = pathname === '/parent/link';

  useEffect(() => {
    if (!loading && !user && !linkPage) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, linkPage, router, pathname]);

  if (loading) return <Spinner label="Loading" />;

  // Not signed in: only the "Add a child" page, which signs people up itself.
  if (!user) {
    return linkPage ? <div className="mx-auto max-w-xl px-6 py-12">{children}</div> : <Spinner label="Redirecting to sign in" />;
  }

  if (user.role !== 'parent') {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <EmptyState
          title="This is the parent and guardian dashboard"
          description="You’re signed in with a different kind of account. To follow a child’s lessons, sign out and create a parent account, or sign in with one."
          action={
            <Link href={accountHome(user)} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
              Go to my dashboard
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <DashboardShell title="Parent dashboard" subtitle={user.name} links={LINKS}>
      {children}
    </DashboardShell>
  );
}
