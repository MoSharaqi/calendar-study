import type { ReactNode } from 'react';

const icon = (d: string): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    className="size-5 shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

/** The nine primary routes (PRD §16). */
export const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: icon('M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10') },
  { href: '/calendar', label: 'Calendar', icon: icon('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4') },
  {
    href: '/courses',
    label: 'My Courses',
    icon: icon('M3 7l9-4 9 4-9 4-9-4zM7 9v5c0 1.5 2.5 3 5 3s5-1.5 5-3V9'),
  },
  {
    href: '/books',
    label: 'My Books',
    icon: icon('M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16M8 7h7'),
  },
  {
    href: '/goals',
    label: 'My Goals',
    icon: icon('M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01'),
  },
  { href: '/exams', label: 'Exams', icon: icon('M9 4h6l1 2h3v15H5V6h3zM9 12l2 2 4-4') },
  {
    href: '/readiness',
    label: 'Academic Readiness',
    icon: icon('M4 20V10M10 20V4M16 20v-7M22 20H2'),
  },
  {
    href: '/history',
    label: 'Study History',
    icon: icon('M12 7v5l3 2M3 12a9 9 0 109-9 9 9 0 00-7 3.3M3 4v4h4'),
  },
  {
    href: '/settings',
    label: 'Settings',
    icon: icon(
      'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-2.9 1.2V21a2 2 0 11-4 0v-.1A1.7 1.7 0 009 19.4a1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.7 1.7 0 004.6 15 1.7 1.7 0 003 14H3a2 2 0 110-4h.1A1.7 1.7 0 004.6 9a1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1A1.7 1.7 0 009 4.6 1.7 1.7 0 0010 3V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
    ),
  },
];

export const QUICK_ACTIONS = [
  { href: '/courses?new=1', label: 'Add Course' },
  { href: '/books?new=1', label: 'Add Book' },
  { href: '/goals?new=1', label: 'Add Goal' },
  { href: '/calendar?new=event', label: 'Add Event' },
  { href: '/calendar?new=session', label: 'Log Study Session' },
] as const;
