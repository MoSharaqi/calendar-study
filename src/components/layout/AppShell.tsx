'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { signOut } from '@/app/(auth)/actions';
import { NAV_ITEMS } from './nav';
import { QuickActions } from './QuickActions';

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                active
                  ? 'bg-brand-50 text-brand-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Brand() {
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2 text-base font-semibold text-slate-900"
    >
      <span
        aria-hidden="true"
        className="bg-brand-600 grid size-8 place-items-center rounded-lg text-white"
      >
        S
      </span>
      Smart Study Planner
    </Link>
  );
}

function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
      >
        Sign out
      </button>
    </form>
  );
}

export function AppShell({ displayName, children }: { displayName: string; children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const d = drawerRef.current;
    if (!d) return;
    if (drawerOpen && !d.open) d.showModal();
    if (!drawerOpen && d.open) d.close();
  }, [drawerOpen]);

  // Close the drawer on navigation (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawerOpen(false);
  }

  return (
    <div className="min-h-dvh lg:pl-64">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white px-3 py-4 lg:flex">
        <div className="px-2">
          <Brand />
        </div>
        <div className="mt-4 px-1">
          <QuickActions />
        </div>
        <nav aria-label="Main" className="mt-4 flex-1 overflow-y-auto">
          <NavLinks />
        </nav>
        <div className="border-t border-slate-200 pt-3">
          <p className="truncate px-3 pb-1 text-xs text-slate-600">Signed in as {displayName}</p>
          <SignOutButton />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
          </svg>
        </button>
        <span className="truncate text-sm font-semibold">Smart Study Planner</span>
        <QuickActions compact />
      </header>

      {/* Mobile drawer */}
      <dialog
        ref={drawerRef}
        aria-label="Navigation"
        onClose={() => setDrawerOpen(false)}
        onClick={(e) => e.target === drawerRef.current && setDrawerOpen(false)}
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] bg-white p-0 lg:hidden"
      >
        <div className="flex h-full flex-col px-3 py-4">
          <div className="flex items-center justify-between px-2">
            <Brand />
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <nav aria-label="Main" className="mt-4 flex-1 overflow-y-auto">
            <NavLinks onNavigate={() => setDrawerOpen(false)} />
          </nav>
          <div className="border-t border-slate-200 pt-3">
            <p className="truncate px-3 pb-1 text-xs text-slate-600">Signed in as {displayName}</p>
            <SignOutButton />
          </div>
        </div>
      </dialog>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl px-3 py-5 outline-none sm:px-6 lg:py-8"
      >
        {children}
      </main>
    </div>
  );
}
