import 'server-only';

import { dbError, notFound } from '../http';

type Res = { data: unknown; error: { code?: string; message: string } | null };

/** Rows from a list query; throws an HttpError on failure. */
export function rows<T>(res: Res): T[] {
  if (res.error) throw dbError(res.error);
  return (res.data ?? []) as T[];
}

/** Exactly one row; RLS-hidden rows surface as 404 (never 403, to avoid confirming existence). */
export function one<T>(res: Res, what = 'Resource'): T {
  if (res.error) {
    if (res.error.code === 'PGRST116') throw notFound(what);
    throw dbError(res.error);
  }
  if (res.data == null) throw notFound(what);
  return res.data as T;
}

/** Zero or one row. */
export function maybe<T>(res: Res): T | null {
  if (res.error) throw dbError(res.error);
  return (res.data ?? null) as T | null;
}
