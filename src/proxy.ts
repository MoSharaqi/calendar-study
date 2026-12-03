/**
 * Auth guard (Next.js 16 "proxy", formerly middleware).
 *
 * - Refreshes the Supabase session cookie on every matched request.
 * - Redirects unauthenticated visitors away from app pages to /login.
 * - Redirects signed-in users away from /login and /register to the dashboard.
 *
 * API routes are NOT redirected here: each route handler verifies the session itself
 * and returns 401 JSON (Constitution §V: authorization is enforced at the handler, and
 * RLS enforces it again in Postgres).
 */
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/register', '/reset-password', '/auth'];
const GUEST_ONLY_PATHS = ['/login', '/register'];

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
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith('/api/')) return response;

  const redirectTo = (path: string) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = '';
    if (path === '/login' && pathname !== '/') target.searchParams.set('next', pathname + search);
    const res = NextResponse.redirect(target);
    // Carry refreshed auth cookies onto the redirect.
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    return res;
  };

  if (!isAuthed && !matches(pathname, PUBLIC_PATHS)) return redirectTo('/login');
  if (isAuthed && (pathname === '/' || matches(pathname, GUEST_ONLY_PATHS))) {
    return redirectTo('/dashboard');
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
