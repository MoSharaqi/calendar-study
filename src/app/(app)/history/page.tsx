import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/misc';
import { formatDate, formatMinutes, formatTime } from '@/lib/format';
import { addDays, daysBetween, toLocalDate, todayIn } from '@/lib/timezone';
import { requireUserOrRedirect } from '@/server/db/client';
import type { StudySessionStatus } from '@/server/db/types';
import { listHistory } from '@/server/services/calendar';
import { getProfile } from '@/server/services/profile';

export const metadata: Metadata = { title: 'Study History' };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TONE: Record<StudySessionStatus, 'emerald' | 'rose' | 'slate' | 'sky' | 'brand'> = {
  completed: 'emerald',
  missed: 'rose',
  cancelled: 'slate',
  in_progress: 'sky',
  planned: 'brand',
};
const LABEL: Record<StudySessionStatus, string> = {
  completed: 'Completed',
  missed: 'Missed',
  cancelled: 'Cancelled',
  in_progress: 'In progress',
  planned: 'Not logged',
};
const TARGET: Record<string, string> = { course_topic: 'Course', book: 'Book', goal_task: 'Goal' };

/** Planned sessions whose time has already passed without being logged. */
function countUnlogged(
  sessions: { status: StudySessionStatus; planned_end_at: string }[],
  now = Date.now(),
) {
  return sessions.filter((s) => s.status === 'planned' && Date.parse(s.planned_end_at) < now)
    .length;
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { db, userId } = await requireUserOrRedirect();
  const profile = await getProfile(db, userId);
  const tz = profile.timezone;
  const today = todayIn(tz);

  const pick = (v: unknown, fallback: string) =>
    typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(v)) ? v : fallback;
  let to = pick(sp.to, today);
  let from = pick(sp.from, addDays(to, -29));
  if (daysBetween(from, to) < 0) [from, to] = [to, from];
  if (daysBetween(from, to) > 365) from = addDays(to, -365);

  const sessions = await listHistory(db, userId, { from, to, tz });
  const completed = sessions.filter((s) => s.status === 'completed');
  const actual = completed.reduce((n, s) => n + (s.actual_minutes ?? s.planned_minutes), 0);
  const planned = sessions
    .filter((s) => s.status !== 'cancelled')
    .reduce((n, s) => n + s.planned_minutes, 0);
  const missed = sessions.filter((s) => s.status === 'missed').length;
  const unlogged = countUnlogged(sessions);

  const byDay = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const d = toLocalDate(s.planned_start_at, tz);
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }

  return (
    <>
      <PageHeader
        title="Study History"
        description="What you planned and what you actually studied."
      />

      <form className="mb-4 flex flex-wrap items-end gap-3" method="get">
        <label className="grid gap-1 text-sm font-medium text-slate-800">
          From
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-800">
          To
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
        >
          Show
        </button>
      </form>

      <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Time studied', formatMinutes(actual)],
          ['Planned', formatMinutes(planned)],
          [
            'Sessions completed',
            `${completed.length} / ${sessions.filter((s) => s.status !== 'cancelled').length}`,
          ],
          ['Missed / not logged', `${missed} / ${unlogged}`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-slate-200 bg-white p-4">
            <dt className="text-xs text-slate-600">{k}</dt>
            <dd className="mt-1 text-xl font-semibold text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>

      {sessions.length === 0 ? (
        <EmptyState
          title="No sessions in this period"
          action={
            <Link
              className="text-brand-700 text-sm font-medium underline"
              href="/calendar?new=session"
            >
              Log a study session
            </Link>
          }
        >
          Sessions you plan or log in the calendar show up here once their time has started.
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          {[...byDay.entries()].map(([day, list]) => (
            <Card
              key={day}
              title={formatDate(day, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            >
              <ul className="divide-y divide-slate-100">
                {list.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <Link
                        href={`/calendar?date=${day}&session=${s.id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        {s.title}
                      </Link>
                      <p className="text-xs text-slate-600">
                        {TARGET[s.target_type]} · {formatTime(s.planned_start_at, tz)}–
                        {formatTime(s.planned_end_at, tz)} · planned{' '}
                        {formatMinutes(s.planned_minutes)}
                        {s.status === 'completed' &&
                          ` · actual ${formatMinutes(s.actual_minutes ?? s.planned_minutes)}`}
                      </p>
                    </div>
                    <Badge tone={TONE[s.status]}>{LABEL[s.status]}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
