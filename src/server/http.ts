import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthContext, type AuthContext } from './db/client';

/** A thrown error that maps to a JSON error response. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);
export const badRequest = (message: string, details?: unknown) =>
  new HttpError(400, message, details);

export function json<T>(data: T, init?: number | ResponseInit): NextResponse {
  return NextResponse.json(data, typeof init === 'number' ? { status: init } : init);
}

/** Supabase/PostgREST error shape (kept structural to avoid coupling to a version). */
interface DbError {
  code?: string;
  message: string;
  details?: string | null;
  hint?: string | null;
}

/** Translate a database error into an HttpError without leaking internals. */
export function dbError(error: DbError): HttpError {
  switch (error.code) {
    case '23503': // foreign_key_violation: referenced row missing or owned by someone else
      return new HttpError(400, 'Referenced item does not exist');
    case '23505':
      return new HttpError(409, 'Item already exists');
    case '23514': // check_violation
    case '22P02': // invalid_text_representation
    case '22007': // invalid_datetime_format
    case '22008':
      return new HttpError(400, 'Invalid value', error.message);
    case '42501': // insufficient_privilege (RLS)
      return new HttpError(403, 'Forbidden');
    case 'PGRST116': // .single() found no row (RLS-hidden rows look identical)
      return notFound();
    default:
      console.error('[db]', error.code, error.message);
      return new HttpError(500, 'Database error');
  }
}

/** Unwrap a Supabase response, throwing an HttpError on failure. */
export function unwrap<T>(res: { data: T | null; error: DbError | null }): T {
  if (res.error) throw dbError(res.error);
  if (res.data === null) throw notFound();
  return res.data;
}

export async function parseJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw badRequest('Request body must be valid JSON');
  }
  return parseWith(schema, body);
}

export function parseQuery<S extends z.ZodType>(request: Request, schema: S): z.output<S> {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  return parseWith(schema, params);
}

export function parseWith<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw badRequest('Validation failed', z.flattenError(result.error));
  }
  return result.data;
}

export const idParam = z.object({ id: z.uuid() });

type RouteContext<P> = { params: Promise<P> };

/**
 * Wrap an authenticated route handler: verifies the session (401 otherwise),
 * validates `[id]` params, and converts thrown errors into JSON responses.
 */
export function withAuth<P extends Record<string, string> = Record<string, never>>(
  handler: (ctx: AuthContext & { request: Request; params: P }) => Promise<Response>,
) {
  return async (request: Request, route: RouteContext<P>): Promise<Response> => {
    try {
      const auth = await getAuthContext();
      if (!auth) return json({ error: 'Unauthorized' }, 401);
      const params = (await route?.params) ?? ({} as P);
      if ('id' in params) parseWith(idParam, { id: params.id });
      return await handler({ ...auth, request, params });
    } catch (err) {
      if (err instanceof HttpError) {
        return json(
          err.details === undefined
            ? { error: err.message }
            : { error: err.message, details: err.details },
          err.status,
        );
      }
      console.error('[api]', err);
      return json({ error: 'Internal server error' }, 500);
    }
  };
}
