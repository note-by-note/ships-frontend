import type { Metadata } from 'next';
import { RequirePermission } from '@/components/layout/admin-guard';
import { PrivateGate } from '@/components/layout/private-gate';
import { ApplicationReview } from '@/components/applications/application-review';

export const metadata: Metadata = { title: 'Review application' };

export default async function ApplicationReviewPage({ params }: PageProps<'/admin/applications/[id]'>) {
  const { id } = await params;
  return (
    <RequirePermission anyOf={['applications.review']}>
      <PrivateGate area="applications">
        <ApplicationReview id={id} />
      </PrivateGate>
    </RequirePermission>
  );
}
