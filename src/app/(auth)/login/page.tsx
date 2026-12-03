import type { Metadata } from 'next';
import { LoginForm } from '../AuthForms';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">Welcome back to Smart Study Planner.</p>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
        >
          That link is invalid or has expired. Please try again.
        </p>
      )}
      <LoginForm next={next} />
    </>
  );
}
