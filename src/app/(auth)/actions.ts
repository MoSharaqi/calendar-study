'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/server/db/client';
import { loginSchema, passwordSchema, registerSchema } from '@/server/validation/profile';

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  message?: string;
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

/** Only allow same-site relative redirects (prevents open redirects via ?next=). */
function safeNext(next: FormDataEntryValue | null): string {
  const n = typeof next === 'string' ? next : '';
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/dashboard';
}

const fields = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string'));

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(fields(fd));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // Same message for unknown email and wrong password.
  if (error) return { error: 'Incorrect email or password.' };
  redirect(safeNext(fd.get('next')));
}

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const raw = fields(fd);
  const parsed = registerSchema.safeParse({ ...raw, timezone: raw.timezone || undefined });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const { email, password, display_name, timezone } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name, timezone: timezone ?? 'UTC' },
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard`,
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect('/dashboard');
  return { message: 'Account created. Check your email to confirm your address, then sign in.' };
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.email() }).safeParse(fields(fd));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
  });
  // Never reveal whether the address has an account.
  return { message: 'If an account exists for that email, a reset link is on its way.' };
}

export async function updatePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = z
    .object({ password: passwordSchema, confirm: z.string() })
    .refine((v) => v.password === v.confirm, {
      message: 'Passwords do not match',
      path: ['confirm'],
    })
    .safeParse(fields(fd));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };
  // Invalidate every other session (other devices/browsers) after a password change.
  await supabase.auth.signOut({ scope: 'others' });
  redirect('/dashboard');
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}
