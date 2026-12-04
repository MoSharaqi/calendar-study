/**
 * Session guard (Next.js 16 "proxy", formerly middleware).
 *
 * Sign-up and login are switched off for now: every visitor without a session is
 * given a Supabase *anonymous* (guest) account on their first page view. Their data
 * stays tied to that browser's session cookie and is still isolated by RLS.
 *
 * Requires both "Allow new users to sign up" and "Allow anonymous sign-ins" in
 * Supabase → Authentication → Sign In / Providers.
 *
 * API routes are NOT handled here: each route handler verifies the session itself
 * and returns 401 JSON (authorization is enforced at the handler and again by RLS).
 */
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/** Old auth routes, now retired: send them to the dashboard. */
const RETIRED_PATHS = ['/login', '/register', '/reset-password', '/auth'];

function matches(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return new NextResponse('Server is missing Supabase configuration.', { status: 500 });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getClaims() verifies the JWT and refreshes an expired session when needed.
  const { data } = await supabase.auth.getClaims();
  const isAuthed = typeof data?.claims?.sub === 'string';
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/')) return response;

  if (!isAuthed) {
    // The new session's cookies are written onto both the request and the response
    // by `setAll`, so this same request already renders as the guest.
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      return new NextResponse(
        `Could not start a guest session (${error.message}). In Supabase → Authentication → Sign In / Providers, turn on both “Allow new users to sign up” and “Allow anonymous sign-ins”.`,
        { status: 503 },
      );
    }
  }

  if (pathname === '/' || matches(pathname, RETIRED_PATHS)) {
    const target = request.nextUrl.clone();
    target.pathname = '/dashboard';
    target.search = '';
    const res = NextResponse.redirect(target);
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    return res;
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
