import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from '@/components/ui/misc';
import { formatDate, formatMinutes, formatTime } from '@/lib/format';
import { requireUserOrRedirect } from '@/server/db/client';
import { getDashboard, type AlertSeverity } from '@/server/services/dashboard';

export const metadata: Metadata = { title: 'Dashboard' };

const SEVERITY: Record<AlertSeverity, { tone: 'rose' | 'amber' | 'sky'; label: string }> = {
  critical: { tone: 'rose', label: 'Urgent' },
  warning: { tone: 'amber', label: 'Attention' },
  info: { tone: 'sky', label: 'Info' },
};

function greeting(name: string | null) {
  return name ? `Hello, ${name}` : 'Your day';
}

export default async function DashboardPage() {
  const { db, userId } = await requireUserOrRedirect();
  const d = await getDashboard(db, userId);
  const { workload: w, progress: p, goals: g } = d;
  const capacityPct =
    w.availableMinutes > 0
      ? (w.plannedMinutes / w.availableMinutes) * 100
      : w.plannedMinutes > 0
        ? 100
        : 0;
  const sessionsDonePct =
    p.completedSessions + p.remainingSessions > 0
      ? (p.completedSessions / (p.completedSessions + p.remainingSessions)) * 100
      : 0;
  const hasGoals = g.courses.length + g.books.length + g.achievements.length > 0;

  return (
    <>
      <PageHeader
        title={greeting(d.displayName)}
        description={`${formatDate(d.date, { weekday: 'long', month: 'long', day: 'numeric' })} · ${d.timezone.replaceAll('_', ' ')}`}
        actions={
          <Link
            href="/calendar?new=session"
            className="bg-brand-600 hover:bg-brand-700 rounded-lg px-4 py-2 text-sm font-medium text-white"
          >
            Log study session
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Top task */}
        <Card title="Top task" className="md:col-span-2 xl:col-span-1">
          {d.topPriority ? (
            <div>
              <p className="text-lg font-semibold text-slate-900">{d.topPriority.title}</p>
              <p className="mt-0.5 text-sm text-slate-700">
                {d.topPriority.reason}
                {d.topPriority.start_at &&
                  ` · starts ${formatTime(d.topPriority.start_at, d.timezone)}`}
              </p>
              <Link
                href={d.topPriority.href}
                className="text-brand-700 mt-3 inline-block text-sm font-medium underline"
              >
                Open
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-700">
              Nothing urgent.{' '}
              <Link href="/calendar" className="text-brand-700 font-medium underline">
                Plan a session
              </Link>{' '}
              in one of today’s free slots.
            </p>
          )}
        </Card>

        {/* Workload */}
        <Card title="Today's workload">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-600">Free for study</dt>
              <dd className="text-xl font-semibold text-slate-900">
                {formatMinutes(w.availableMinutes)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Planned</dt>
              <dd
                className={`text-xl font-semibold ${w.overCapacity ? 'text-rose-700' : 'text-slate-900'}`}
              >
                {formatMinutes(w.plannedMinutes)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Still to do</dt>
              <dd className="font-semibold text-slate-900">
                {formatMinutes(w.estimatedWorkloadMinutes)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Open items</dt>
              <dd className="font-semibold text-slate-900">{w.remainingTaskCount}</dd>
            </div>
          </dl>
          <div className="mt-3">
            <ProgressBar
              value={capacityPct}
              label="Planned time as a share of free time"
              tone={w.overCapacity ? 'rose' : capacityPct > 80 ? 'amber' : 'brand'}
            />
            {w.overCapacity && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                More planned than you have free time for today.
              </p>
            )}
          </div>
        </Card>

        {/* Progress */}
        <Card title="Today's progress">
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-slate-600">Done</dt>
              <dd className="text-xl font-semibold text-emerald-700">{p.completedSessions}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Remaining</dt>
              <dd className="text-xl font-semibold text-slate-900">{p.remainingSessions}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Missed</dt>
              <dd
                className={`text-xl font-semibold ${p.missedSessions ? 'text-rose-700' : 'text-slate-900'}`}
              >
                {p.missedSessions}
              </dd>
            </div>
          </dl>
          <div className="mt-3">
            <ProgressBar value={sessionsDonePct} label="Sessions completed today" tone="emerald" />
            <p className="mt-1 text-xs text-slate-600">
              Studied {formatMinutes(p.actualMinutes)} of {formatMinutes(p.plannedMinutes)} planned
              {p.completedTopicsCount > 0 &&
                ` · ${p.completedTopicsCount} topic${p.completedTopicsCount === 1 ? '' : 's'} covered`}
            </p>
          </div>
        </Card>

        {/* Alerts */}
        <Card
          title={`Alerts${d.alerts.length ? ` (${d.alerts.length})` : ''}`}
          className="md:col-span-2 xl:col-span-1"
        >
          {d.alerts.length === 0 ? (
            <p className="text-sm text-slate-700">All clear. Nothing overdue or conflicting.</p>
          ) : (
            <ul className="space-y-2">
              {d.alerts.slice(0, 8).map((a) => (
                <li key={a.id}>
                  <Link href={a.href} className="block rounded-lg px-2 py-1.5 hover:bg-slate-50">
                    <span className="flex items-center gap-2">
                      <Badge tone={SEVERITY[a.severity].tone}>{SEVERITY[a.severity].label}</Badge>
                      <span className="text-sm font-medium text-slate-900">{a.title}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-600">{a.detail}</span>
                  </Link>
                </li>
              ))}
              {d.alerts.length > 8 && (
                <li className="px-2 text-xs text-slate-600">and {d.alerts.length - 8} more</li>
              )}
            </ul>
          )}
        </Card>

        {/* Today's sessions */}
        <Card title="Today's sessions" className="md:col-span-2 xl:col-span-2">
          {d.sessions.length === 0 ? (
            <p className="text-sm text-slate-700">
              No sessions planned today.{' '}
              <Link
                href={`/calendar?date=${d.date}`}
                className="text-brand-700 font-medium underline"
              >
                Open the calendar
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.sessions.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/calendar?date=${d.date}&session=${s.id}`}
                    className="flex items-center justify-between gap-2 py-2 hover:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {s.title}
                      </span>
                      <span className="text-xs text-slate-600">
                        {formatTime(s.planned_start_at, d.timezone)}–
                        {formatTime(s.planned_end_at, d.timezone)} · P{s.priority_rank}
                      </span>
                    </span>
                    <Badge
                      tone={
                        s.status === 'completed'
                          ? 'emerald'
                          : s.status === 'missed'
                            ? 'rose'
                            : s.status === 'in_progress'
                              ? 'sky'
                              : 'brand'
                      }
                    >
                      {s.status.replace('_', ' ')}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Goal progress */}
      <h2 className="mt-8 mb-3 text-lg font-semibold text-slate-900">Goal progress</h2>
      {!hasGoals ? (
        <EmptyState
          title="Nothing to track yet"
          action={
            <div className="flex flex-wrap justify-center gap-2 text-sm font-medium">
              <Link
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
                href="/courses?new=1"
              >
                Add course
              </Link>
              <Link
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
                href="/books?new=1"
              >
                Add book
              </Link>
              <Link
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
                href="/goals?new=1"
              >
                Add goal
              </Link>
            </div>
          }
        >
          Add courses, books or personal goals to see their progress here.
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {(
            [
              ['Courses', g.courses, '/courses#course-'],
              ['Books', g.books, '/books#book-'],
              ['Personal goals', g.achievements, '/goals#goal-'],
            ] as const
          ).map(([label, items, prefix]) => (
            <Card key={label} title={label}>
              {items.length === 0 ? (
                <p className="text-sm text-slate-600">None active.</p>
              ) : (
                <ul className="space-y-3">
                  {items.map((it) => (
                    <li key={it.id}>
                      <Link
                        href={`${prefix}${it.id}`}
                        className="block rounded-lg hover:bg-slate-50"
                      >
                        <span className="flex justify-between gap-2 text-sm">
                          <span className="truncate font-medium text-slate-900">{it.title}</span>
                          <span className="shrink-0 text-slate-700">{it.percent}%</span>
                        </span>
                        <span className="my-1 block">
                          <ProgressBar
                            value={it.percent}
                            label={`${it.title} progress`}
                            tone={
                              'pace' in it && (it.pace === 'behind' || it.pace === 'overdue')
                                ? 'amber'
                                : 'brand'
                            }
                          />
                        </span>
                        <span className="block text-xs text-slate-600">{it.detail}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
