'use client';

import { Card } from '@/components/ui/misc';
import { formatMinutes, formatTime } from '@/lib/format';
import { TimeGrid, type TimeGridProps } from './TimeGrid';

type Props = Omit<TimeGridProps, 'dates'> & { date: string };

/** Hour-by-hour view of one day, with its free study slots listed beside the grid. */
export function DailyCalendar({ date, ...grid }: Props) {
  const { data, sessions, tz } = grid;
  const day = data.byDate.find((d) => d.date === date);
  const active = sessions.filter((s) => s.status !== 'cancelled');
  const planned = active.reduce((n, s) => n + s.planned_minutes, 0);
  const available = day?.availableMinutes ?? 0;
  const free = data.available.filter((w) => Date.parse(w.end_at) > Date.parse(w.start_at));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <TimeGrid dates={[date]} {...grid} />
      <div className="grid content-start gap-4">
        <Card title="Today's capacity">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-600">Free for study</dt>
              <dd className="text-lg font-semibold text-slate-900">{formatMinutes(available)}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Planned</dt>
              <dd
                className={`text-lg font-semibold ${planned > available ? 'text-rose-700' : 'text-slate-900'}`}
              >
                {formatMinutes(planned)}
              </dd>
            </div>
          </dl>
          {planned > available && (
            <p className="mt-2 text-xs font-medium text-rose-700">
              You’ve planned more than your free time.
            </p>
          )}
        </Card>
        <Card title="Free slots">
          {free.length === 0 ? (
            <p className="text-sm text-slate-600">No free time left today.</p>
          ) : (
            <ul className="space-y-1.5">
              {free.map((w) => {
                const mins = Math.round((Date.parse(w.end_at) - Date.parse(w.start_at)) / 60_000);
                return (
                  <li key={w.start_at} className="flex items-center justify-between text-sm">
                    <span className="text-slate-800">
                      {formatTime(w.start_at, tz)}–{formatTime(w.end_at, tz)}
                    </span>
                    <span className="text-slate-600">{formatMinutes(mins)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-slate-600">
            Click a green slot in the grid to plan a session there. Drag sessions to move them; drag
            the bottom edge to resize.
          </p>
        </Card>
      </div>
    </div>
  );
}
