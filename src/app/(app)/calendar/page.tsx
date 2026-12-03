import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar/CalendarView';
import {
  eachDate,
  localDateRangeInterval,
  normalizeTime,
  parseTimeToMinutes,
  todayIn,
  weekRange,
} from '@/lib/timezone';
import { requireUserOrRedirect } from '@/server/db/client';
import { getCalendar, listSessions } from '@/server/services/calendar';
import { getProfile } from '@/server/services/profile';
import { getActiveRoutine } from '@/server/services/routines';
import { listSessionTargets } from '@/server/services/targets';

export const metadata: Metadata = { title: 'Calendar' };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { db, userId } = await requireUserOrRedirect();
  const profile = await getProfile(db, userId);
  const tz = profile.timezone;
  const today = todayIn(tz);

  const rawDate = typeof sp.date === 'string' ? sp.date : '';
  const date = DATE_RE.test(rawDate) && !Number.isNaN(Date.parse(rawDate)) ? rawDate : today;
  const view = sp.view === 'week' ? 'week' : 'day';
  const span = view === 'week' ? weekRange(date) : { start: date, end: date };
  const dates = eachDate(span.start, span.end);
  const range = localDateRangeInterval(span.start, span.end, tz);

  const [data, sessions, options, routine] = await Promise.all([
    getCalendar(db, userId, range),
    listSessions(db, userId, range),
    listSessionTargets(db, userId),
    getActiveRoutine(db, userId),
  ]);

  return (
    <CalendarView
      view={view}
      date={date}
      dates={dates}
      today={today}
      data={data}
      sessions={sessions}
      options={options}
      wakeMinutes={parseTimeToMinutes(normalizeTime(routine.wake_time))}
    />
  );
}
