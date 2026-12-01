import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ParentShell } from '@/components/layout/parent-shell';

export const metadata: Metadata = {
  title: 'Parent dashboard',
  robots: { index: false },
  // The consent link can be in the address of "Add a child"; never pass it on.
  referrer: 'no-referrer',
};

export default function ParentLayout({ children }: { children: ReactNode }) {
  return <ParentShell>{children}</ParentShell>;
}
