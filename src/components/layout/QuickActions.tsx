'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { QUICK_ACTIONS } from './nav';

/** Disclosure menu of creation shortcuts; keyboard accessible (Escape closes, arrows move). */
export function QuickActions({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    rootRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
      buttonRef.current?.focus();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const links = [...(rootRef.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])];
      const i = links.indexOf(document.activeElement as HTMLAnchorElement);
      const next =
        e.key === 'ArrowDown' ? (i + 1) % links.length : (i - 1 + links.length) % links.length;
      links[next]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className={`bg-brand-600 hover:bg-brand-700 inline-flex items-center justify-center gap-1.5 rounded-lg font-medium text-white ${
          compact ? 'px-3 py-2 text-sm' : 'w-full px-3 py-2 text-sm'
        }`}
      >
        <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
          <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        {compact ? 'New' : 'Quick actions'}
      </button>
      {open && (
        <ul
          id={menuId}
          className={`absolute z-40 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-lg ${compact ? 'right-0' : 'left-0'}`}
        >
          {QUICK_ACTIONS.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm text-slate-800 hover:bg-slate-100 focus:bg-slate-100"
              >
                {a.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
