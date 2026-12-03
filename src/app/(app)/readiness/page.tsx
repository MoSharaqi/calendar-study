import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState, PageHeader } from '@/components/ui/misc';

export const metadata: Metadata = { title: 'Academic Readiness' };

/**
 * Placeholder. Readiness is evidence-based (practice and assessment results), not a
 * re-labelled coverage percentage, so it is deliberately not derived from course progress here.
 */
export default function ReadinessPage() {
  return (
    <>
      <PageHeader
        title="Academic Readiness"
        description="How prepared you are, based on evidence from practice and assessments."
      />
      <EmptyState
        title="Readiness tracking is coming soon"
        action={
          <Link href="/courses" className="text-brand-700 text-sm font-medium underline">
            Review course progress
          </Link>
        }
      >
        Readiness will be measured from practice results, not from how many topics you’ve covered.
        Until then, use topic statuses in My Courses to track coverage.
      </EmptyState>
    </>
  );
}
