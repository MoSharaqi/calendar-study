'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ErrorBanner, PageHeader } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { addDays, minutesToTime } from '@/lib/timezone';
import { DailyCalendar } from './DailyCalendar';
import { EventForm } from './EventForm';
import { ConflictList, SessionForm } from './SessionForm';
import type {
  CalendarDto,
  CalendarView as View,
  ConflictDto,
  SessionDraft,
  SessionDto,
  TargetOptions,
} from './types';
import { WeeklyCalendar } from './WeeklyCalendar';

interface Props {
  view: View;
  date: string;
  dates: string[];
  today: string;
  data: CalendarDto;
  sessions: SessionDto[];
  options: TargetOptions;
  wakeMinutes: number;
}

export function CalendarView({
  view,
  date,
  dates,
  today,
  data,
  sessions,
  options,
  wakeMinutes,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tz = data.timezone;

  const [draft, setDraft] = useState<SessionDraft>({ date, start: '18:00', end: '19:00' });
  const [overrides, setOverrides] = useState<Record<string, { start: number; end: number }>>({});
  const [moveConflicts, setMoveConflicts] = useState<{
    title: string;
    conflicts: ConflictDto[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Optimistic drag results stay until the server data refreshes.
  const [seenSessions, setSeenSessions] = useState(sessions);
  if (seenSessions !== sessions) {
    setSeenSessions(sessions);
    setOverrides({});
  }

  const newParam = params.get('new');
  const sessionId = params.get('session');
  const eventId = params.get('event');
  const editingSession = sessionId ? (sessions.find((s) => s.id === sessionId) ?? null) : null;
  const editingEvent = eventId ? (data.events.find((e) => e.event_id === eventId) ?? null) : null;
  const sessionOpen = newParam === 'session' || editingSession !== null;
  const eventOpen = newParam === 'event' || editingEvent !== null;

  function setParams(update: Record<string, string | null>) {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(update)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  const closeModals = () => setParams({ new: null, session: null, event: null });
  const saved = () => {
    closeModals();
    router.refresh();
  };

  const href = (d: string, v: View = view) => `${pathname}?view=${v}&date=${d}`;
  const step = view === 'week' ? 7 : 1;

  const shown = sessions.map((s) => {
    const o = overrides[s.id];
    return o
      ? {
          ...s,
          planned_start_at: new Date(o.start).toISOString(),
          planned_end_at: new Date(o.end).toISOString(),
        }
      : s;
  });

  async function moveSession(id: string, start: number, end: number) {
    const s = sessions.find((x) => x.id === id);
    setOverrides((o) => ({ ...o, [id]: { start, end } }));
    setError(null);
    try {
      const res = await api<{ conflicts: ConflictDto[] }>(`/api/study-sessions/${id}`, 'PATCH', {
        planned_start_at: new Date(start).toISOString(),
        planned_end_at: new Date(end).toISOString(),
      });
      if (res.conflicts.length && s) setMoveConflicts({ title: s.title, conflicts: res.conflicts });
    } catch (err) {
      setError(errorMessage(err));
      setOverrides((o) => {
        const { [id]: _, ...rest } = o;
        return rest;
      });
    }
    router.refresh();
  }

  function openNewSession(d: SessionDraft) {
    setDraft(d);
    setParams({ new: 'session', session: null, event: null });
  }

  const grid = {
    today,
    tz,
    data,
    sessions: shown,
    scrollToMinutes: wakeMinutes,
    onSessionOpen: (id: string) => setParams({ session: id, new: null, event: null }),
    onEventOpen: (id: string) => setParams({ event: id, new: null, session: null }),
    onSessionMove: (id: string, start: number, end: number) => void moveSession(id, start, end),
    onSlotPick: (d: string, startMin: number, endMin: number) =>
      openNewSession({ date: d, start: minutesToTime(startMin), end: minutesToTime(endMin) }),
  };

  const title =
    view === 'week'
      ? `${formatDate(dates[0]!, { month: 'short', day: 'numeric' })} – ${formatDate(dates[dates.length - 1]!, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <>
      <PageHeader
        title="Calendar"
        description={<span>Times shown in {tz.replaceAll('_', ' ')}.</span>}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setParams({ new: 'event', session: null, event: null })}
            >
              Add event
            </Button>
            <Button onClick={() => openNewSession({ date, start: '18:00', end: '19:00' })}>
              Add study session
            </Button>
          </>
        }
      />

      <nav
        aria-label="Calendar navigation"
        className="mb-4 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-1">
          <Link
            href={href(addDays(date, -step))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
            aria-label={view === 'week' ? 'Previous week' : 'Previous day'}
          >
            ‹
          </Link>
          <Link
            href={href(today)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            Today
          </Link>
          <Link
            href={href(addDays(date, step))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
            aria-label={view === 'week' ? 'Next week' : 'Next day'}
          >
            ›
          </Link>
          <h2 className="ml-2 text-base font-semibold text-slate-900" aria-live="polite">
            {title}
          </h2>
        </div>
        <div
          className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5"
          role="group"
          aria-label="View"
        >
          {(['day', 'week'] as const).map((v) => (
            <Link
              key={v}
              href={href(date, v)}
              aria-current={view === v ? 'page' : undefined}
              className={`rounded-md px-3 py-1 text-sm font-medium ${view === v ? 'bg-brand-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              {v === 'day' ? 'Daily' : 'Weekly'}
            </Link>
          ))}
        </div>
      </nav>

      <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-700" aria-label="Legend">
        <Legend className="border border-dashed border-emerald-400 bg-emerald-50">Free</Legend>
        <Legend className="bg-brand-600">Study session</Legend>
        <Legend className="bg-sky-200">Event</Legend>
        <Legend className="border-l-4 border-slate-500 bg-slate-100">Fixed routine</Legend>
        <Legend className="border-l-4 border-dashed border-amber-500 bg-amber-50">Flexible</Legend>
        <Legend className="bg-slate-200">Sleep</Legend>
      </div>

      <div className="mb-3">
        <ErrorBanner message={error} />
      </div>

      {view === 'week' ? (
        <WeeklyCalendar dates={dates} {...grid} />
      ) : (
        <DailyCalendar date={date} {...grid} />
      )}

      <Modal
        open={sessionOpen}
        onClose={closeModals}
        title={editingSession ? 'Edit study session' : 'New study session'}
        wide
      >
        {sessionOpen && (
          <SessionForm
            key={editingSession?.id ?? `new-${draft.date}-${draft.start}`}
            session={editingSession}
            draft={draft}
            tz={tz}
            options={options}
            calendar={data}
            sessions={sessions}
            onClose={closeModals}
            onSaved={saved}
          />
        )}
      </Modal>

      <Modal
        open={eventOpen}
        onClose={closeModals}
        title={editingEvent ? 'Edit event' : 'New event'}
      >
        {eventOpen && (
          <EventForm
            key={editingEvent?.event_id ?? 'new'}
            event={editingEvent}
            draftDate={date}
            tz={tz}
            options={options}
            onClose={closeModals}
            onSaved={saved}
          />
        )}
      </Modal>

      <Modal
        open={moveConflicts !== null}
        onClose={() => setMoveConflicts(null)}
        title="Moved, with overlaps"
      >
        {moveConflicts && (
          <div className="grid gap-4">
            <p className="text-sm text-slate-800">“{moveConflicts.title}” now overlaps:</p>
            <ConflictList conflicts={moveConflicts.conflicts} tz={tz} />
            <div className="flex justify-end">
              <Button onClick={() => setMoveConflicts(null)}>Got it</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-3 w-4 rounded-sm ${className}`} aria-hidden="true" />
      {children}
    </span>
  );
}
