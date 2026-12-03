import type { Metadata } from 'next';
import { getAuthContext } from '@/server/db/client';
import { NewPasswordForm, RequestResetForm } from '../AuthForms';

export const metadata: Metadata = { title: 'Reset password' };

/**
 * Without a session: request a reset email. With a session (arrived via the emailed
 * recovery link, which the callback exchanged for a session): choose a new password.
 */
export default async function ResetPasswordPage() {
  const auth = await getAuthContext();
  return auth ? (
    <>
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">For {auth.email ?? 'your account'}.</p>
      <NewPasswordForm />
    </>
  ) : (
    <>
      <h1 className="text-xl font-semibold">Reset your password</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">We’ll email you a link to set a new one.</p>
      <RequestResetForm />
    </>
  );
}
