import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ParentLink } from '@/components/parent/parent-link';
import { Spinner } from '@/components/ui';

export const metadata: Metadata = { title: 'Add a child' };

export default function ParentLinkPage() {
  return (
    // useSearchParams needs a Suspense boundary to keep the route static.
    <Suspense fallback={<Spinner />}>
      <ParentLink />
    </Suspense>
  );
}
