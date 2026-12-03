import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-slate-600">That page doesn’t exist, or it belongs to another account.</p>
      <Link href="/dashboard" className="text-brand-700 font-medium underline">
        Back to dashboard
      </Link>
    </main>
  );
}
