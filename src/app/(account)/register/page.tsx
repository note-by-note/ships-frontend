import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RegisterForm } from '@/components/account/register-form';
import { Spinner } from '@/components/ui';

export const metadata: Metadata = { title: 'Create an account' };

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      {/* useSearchParams needs a Suspense boundary to keep the route static. */}
      <Suspense fallback={<Spinner />}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}
