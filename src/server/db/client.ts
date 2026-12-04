import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

export type Db = SupabaseClient;

export interface AuthContext {
  db: Db;
  userId: string;
  email: string | null;
}

export function supabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local.',
    );
  }
  return { url, anonKey };
}

/**
 * Supabase client bound to the current request's auth cookies. Queries run as the
 * signed-in user, so Postgres RLS enforces ownership on every row.
 */
export async function createSupabaseServerClient(): Promise<Db> {
  const { url, anonKey } = supabaseEnv();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy
          // refreshes the session on every request, so this is safe to ignore.
        }
      },
    },
  });
}

/** Client that authenticates with a bearer access token (for non-browser API consumers). */
function createSupabaseBearerClient(token: string): Db {
  const { url, anonKey } = supabaseEnv();
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Resolve the authenticated user for this request, verifying the JWT server-side.
 * Accepts the session cookie (web) or `Authorization: Bearer <access_token>` (other clients).
 * Returns null when unauthenticated.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const authHeader = (await headers()).get('authorization');
  const bearer = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1];

  const db = bearer ? createSupabaseBearerClient(bearer) : await createSupabaseServerClient();
  const { data, error } = await db.auth.getClaims(bearer);
  const claims = data?.claims;
  if (error || !claims || typeof claims.sub !== 'string') return null;

  const email = typeof claims.email === 'string' ? claims.email : null;
  const sub = claims.sub;
  return { db, userId: sub, email };
});

/** For Server Components / Actions: the auth context, or reload so the proxy can start a guest session. */
export async function requireUserOrRedirect(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/dashboard');
  return ctx;
}
