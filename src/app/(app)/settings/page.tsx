import type { Metadata } from 'next';
import { ProfileForm } from '@/components/settings/ProfileForm';
import { RoutineEditor } from '@/components/settings/RoutineEditor';
import { PageHeader } from '@/components/ui/misc';
import { localDateRangeInterval, todayIn, weekRange } from '@/lib/timezone';
import { requireUserOrRedirect } from '@/server/db/client';
import { loadAvailability } from '@/server/services/availability';
import { getProfile } from '@/server/services/profile';
import { getRoutineWithBlocks } from '@/server/services/routines';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const { db, userId, email } = await requireUserOrRedirect();
  const profile = await getProfile(db, userId);
  const week = weekRange(todayIn(profile.timezone));
  const [routine, { result }] = await Promise.all([
    getRoutineWithBlocks(db, userId),
    loadAvailability(db, userId, localDateRangeInterval(week.start, week.end, profile.timezone), {
      profile,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your profile, time zone, daily routine and real availability."
      />
      <div className="grid gap-5">
        <ProfileForm profile={profile} email={email} />
        <RoutineEditor
          routine={routine}
          breakBufferMinutes={profile.break_buffer_minutes}
          weekAvailability={result.byDate.filter((d) => d.date >= week.start && d.date <= week.end)}
          totalAvailableMinutes={result.totalAvailableMinutes}
        />
      </div>
    </>
  );
}
