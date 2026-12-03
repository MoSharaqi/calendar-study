import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState, PageHeader } from '@/components/ui/misc';

export const metadata: Metadata = { title: 'Exams' };

/** Placeholder: exam planning arrives in a later feature. */
export default function ExamsPage() {
  return (
    <>
      <PageHeader title="Exams" description="Plan revision around your exam dates." />
      <EmptyState
        title="Exam planning is coming soon"
        action={
          <Link href="/calendar?new=event" className="text-brand-700 text-sm font-medium underline">
            Add an exam as a deadline event
          </Link>
        }
      >
        For now, add exams as deadline events in the calendar so they appear on your dashboard and
        weekly view.
      </EmptyState>
    </>
  );
}
