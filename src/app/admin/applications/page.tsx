import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RequirePermission } from '@/components/layout/admin-guard';
import { ReviewQueue } from '@/components/applications/review-queue';
import { PrivateGate } from '@/components/layout/private-gate';
import { ApplicationTabs } from '@/components/layout/staff-shell';
import { Spinner } from '@/components/ui';

export const metadata: Metadata = { title: 'Review applications' };

export default function ReviewQueuePage() {
  return (
    <RequirePermission anyOf={['applications.review']}>
      <ApplicationTabs />
      <PrivateGate area="applications">
        <Suspense fallback={<Spinner />}>
          <ReviewQueue />
        </Suspense>
      </PrivateGate>
    </RequirePermission>
  );
}
