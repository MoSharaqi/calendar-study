'use client';

import Link from 'next/link';
import { useActionState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { ErrorBanner } from '@/components/ui/misc';
import { login, register, requestPasswordReset, updatePassword, type FormState } from './actions';

const first = (s: FormState, k: string) => s.fieldErrors?.[k]?.[0];

function Notice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
    >
      {message}
    </p>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <ErrorBanner message={state.error ?? null} />
      <input type="hidden" name="next" value={next ?? ''} />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={first(state, 'email')}
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={first(state, 'password')}
      />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
      <div className="flex justify-between text-sm">
        <Link
          href="/reset-password"
          className="text-brand-700 font-medium underline-offset-2 hover:underline"
        >
          Forgot password?
        </Link>
        <Link
          href="/register"
          className="text-brand-700 font-medium underline-offset-2 hover:underline"
        >
          Create an account
        </Link>
      </div>
    </form>
  );
}

const noSubscribe = () => () => {};
const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, {});
  // The device zone is only known on the client; the server renders an empty value.
  const tz = useSyncExternalStore(noSubscribe, deviceTimeZone, () => '');

  return (
    <form action={action} className="space-y-4" noValidate>
      <ErrorBanner message={state.error ?? null} />
      <Notice message={state.message} />
      <input type="hidden" name="timezone" value={tz} />
      <Input
        label="Display name"
        name="display_name"
        autoComplete="name"
        required
        maxLength={100}
        error={first(state, 'display_name')}
      />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={first(state, 'email')}
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        error={first(state, 'password')}
      />
      {tz && (
        <p className="text-xs text-slate-600">
          Time zone detected: {tz}. You can change it later in Settings.
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </Button>
      <p className="text-center text-sm text-slate-700">
        Already have an account?{' '}
        <Link
          href="/login"
          className="text-brand-700 font-medium underline-offset-2 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function RequestResetForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Notice message={state.message} />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={first(state, 'email')}
      />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Sending…' : 'Send reset link'}
      </Button>
      <p className="text-center text-sm">
        <Link
          href="/login"
          className="text-brand-700 font-medium underline-offset-2 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <ErrorBanner message={state.error ?? null} />
      <Input
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        error={first(state, 'password')}
      />
      <Input
        label="Confirm new password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={first(state, 'confirm')}
      />
      <p className="text-xs text-slate-600">Saving signs you out on all other devices.</p>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Saving…' : 'Set new password'}
      </Button>
    </form>
  );
}
