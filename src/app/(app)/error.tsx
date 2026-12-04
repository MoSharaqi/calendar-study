'use client';

import { useEffect } from 'react';

/** Shown when a signed-in page fails to load (e.g. the database is unreachable or not migrated). */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm"
    >
      <h1 className="text-lg font-semibold text-slate-900">
        Something went wrong loading this page
      </h1>
      <p className="mt-2 text-sm text-slate-700">
        Your data is safe. Try again in a moment. If it keeps happening, the server may not be able
        to reach the database.
      </p>
      {error.digest && <p className="mt-2 text-xs text-slate-600">Reference: {error.digest}</p>}
      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="bg-brand-600 hover:bg-brand-700 rounded-lg px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
        <a
          href="/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Go to dashboard
        </a>
      </div>
    </div>
  );
}
