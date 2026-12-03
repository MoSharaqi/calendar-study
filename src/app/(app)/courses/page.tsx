import type { Metadata } from 'next';
import { CoursesManager } from '@/components/goals/CoursesManager';
import { requireUserOrRedirect } from '@/server/db/client';
import { listCoursesWithTopics } from '@/server/services/courses';
import { getProfile } from '@/server/services/profile';

export const metadata: Metadata = { title: 'My Courses' };

export default async function CoursesPage() {
  const { db, userId } = await requireUserOrRedirect();
  const [courses, profile] = await Promise.all([
    listCoursesWithTopics(db, userId),
    getProfile(db, userId),
  ]);
  return (
    <CoursesManager
      courses={courses}
      timezone={profile.timezone}
      defaultSemester={profile.active_semester}
    />
  );
}
