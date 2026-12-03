'use client';

import { Card, ProgressBar } from '@/components/ui/misc';
import { formatDate, formatMinutes, formatTime } from '@/lib/format';
import { toLocalDate } from '@/lib/timezone';
import { TimeGrid, type TimeGridProps } from './TimeGrid';

type Props = Omit<TimeGridProps, 'dates'> & { dates: string[] };

/** Seven-day grid with a per-day workload summary and the week's deadlines. */
export function WeeklyCalendar({ dates, ...grid }: Props) {
  const { data, sessions, tz, today } = grid;
  const active = sessions.filter((s) => s.status !== 'cancelled');

  const perDay = dates.map((date) => {
    const available = data.byDate.find((d) => d.date === date)?.availableMinutes ?? 0;
    const daySessions = active.filter((s) => toLocalDate(s.planned_start_at, tz) === date);
    const planned = daySessions.reduce((n, s) => n + s.planned_minutes, 0);
    const done = daySessions
      .filter((s) => s.status === 'completed')
      .reduce((n, s) => n + (s.actual_minutes ?? s.planned_minutes), 0);
    return { date, available, planned, done, sessions: daySessions };
  });
  const totals = perDay.reduce(
    (t, d) => ({
      available: t.available + d.available,
      planned: t.planned + d.planned,
      done: t.done + d.done,
    }),
    { available: 0, planned: 0, done: 0 },
  );

  return (
    <div className="grid gap-4">
      <Card title="Week workload">
        <p className="mb-3 text-sm text-slate-700">
          {formatMinutes(totals.planned)} planned of {formatMinutes(totals.available)} free ·{' '}
          {formatMinutes(totals.done)} done
        </p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {perDay.map((d) => {
            const pct = d.available > 0 ? (d.planned / d.available) * 100 : d.planned > 0 ? 100 : 0;
            const over = d.planned > d.available;
            return (
              <li
                key={d.date}
                className={`rounded-xl border p-2 ${d.date === today ? 'border-brand-300 bg-brand-50' : 'border-slate-200'}`}
              >
                <p className="text-xs font-semibold text-slate-900">{formatDate(d.date)}</p>
                <p className={`text-xs ${over ? 'font-medium text-rose-700' : 'text-slate-600'}`}>
                  {formatMinutes(d.planned)} / {formatMinutes(d.available)}
                </p>
                <div className="mt-1">
                  <ProgressBar
                    value={pct}
                    label={`${formatDate(d.date)} planned vs free time`}
                    tone={over ? 'rose' : pct > 80 ? 'amber' : 'brand'}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Full grid on larger screens; an agenda list on phones where 7 columns can't fit. */}
      <div className="hidden md:block">
        <TimeGrid dates={dates} {...grid} />
      </div>
      <div className="grid gap-3 md:hidden">
        {perDay.map((d) => {
          const events = data.events.filter(
            (e) => e.event_type !== 'deadline' && toLocalDate(e.start_at, tz) === d.date,
          );
          const deadlines = data.deadlines.filter((x) => x.date === d.date);
          const rows = [
            ...events.map((e) => ({
              key: `e-${e.event_id}-${e.start_at}`,
              at: e.start_at,
              end: e.end_at,
              title: e.title,
              kind: 'event' as const,
              id: e.event_id,
            })),
            ...d.sessions.map((s) => ({
              key: `s-${s.id}`,
              at: s.planned_start_at,
              end: s.planned_end_at,
              title: s.title,
              kind: 'session' as const,
              id: s.id,
            })),
          ].sort((a, b) => a.at.localeCompare(b.at));
          return (
            <Card
              key={d.date}
              title={
                <span className={d.date === today ? 'text-brand-700' : ''}>
                  {formatDate(d.date)}
                </span>
              }
            >
              {deadlines.map((x) => (
                <p key={`${x.kind}-${x.id}`} className="mb-1 text-xs font-medium text-rose-800">
                  ⚑ Due: {x.title}
                </p>
              ))}
              {rows.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Nothing scheduled · {formatMinutes(d.available)} free
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <li key={r.key}>
                      <button
                        type="button"
                        onClick={() =>
                          r.kind === 'session' ? grid.onSessionOpen(r.id) : grid.onEventOpen(r.id)
                        }
                        className="flex w-full items-center justify-between gap-2 py-2 text-left text-sm"
                      >
                        <span className="min-w-0 truncate">
                          <span
                            className={`mr-2 inline-block size-2 rounded-full ${r.kind === 'session' ? 'bg-brand-600' : 'bg-sky-600'}`}
                            aria-hidden="true"
                          />
                          {r.title}
                          <span className="sr-only">
                            {r.kind === 'session' ? ' (study session)' : ' (event)'}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-slate-600">
                          {formatTime(r.at, tz)}–{formatTime(r.end, tz)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      {data.deadlines.length > 0 && (
        <Card title="Deadlines this week">
          <ul className="space-y-1 text-sm">
            {data.deadlines.map((x) => (
              <li key={`${x.kind}-${x.id}`} className="flex justify-between gap-2">
                <span className="text-slate-900">{x.title}</span>
                <span className="shrink-0 text-slate-600">
                  {x.at ? `${formatDate(x.date)} ${formatTime(x.at, tz)}` : formatDate(x.date)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
