/** Browser-side JSON client for our own API routes (cookies carry the session). */

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fieldErrors: Record<string, string[] | undefined> = {},
    public readonly formErrors: string[] = [],
  ) {
    super(message);
  }

  /** One readable sentence for an inline error banner. */
  get summary(): string {
    const fields = Object.entries(this.fieldErrors)
      .filter(([, v]) => v && v.length)
      .map(([k, v]) => `${k.replaceAll('_', ' ')}: ${v![0]}`);
    return [...this.formErrors, ...fields].join(' · ') || this.message;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export async function api<T = unknown>(
  path: string,
  method: Method = 'GET',
  body?: unknown,
): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  if (res.status === 401) {
    // A full reload is deliberate: it drops all client state from the expired session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    throw new ApiError('Your session expired. Please sign in again.', 401);
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    details?: { fieldErrors?: Record<string, string[]>; formErrors?: string[] } | string;
  };
  if (!res.ok) {
    const details = typeof data.details === 'object' ? data.details : undefined;
    throw new ApiError(
      data.error ?? `Request failed (${res.status})`,
      res.status,
      details?.fieldErrors,
      details?.formErrors,
    );
  }
  return data as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.summary;
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
