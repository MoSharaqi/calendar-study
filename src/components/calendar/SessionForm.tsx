'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { ErrorBanner } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { formatTime } from '@/lib/format';
import {
  localToUtc,
  MINUTE_MS,
  parseTimeToMinutes,
  toLocalDate,
  toLocalTime,
} from '@/lib/timezone';
import type { StudySessionStatus, StudyTargetType } from '@/server/db/types';
import { previewConflicts } from './conflicts';
import type { CalendarDto, ConflictDto, SessionDraft, SessionDto, TargetOptions } from './types';

const STATUS_LABEL: Record<StudySessionStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  completed: 'Completed',
  missed: 'Missed',
  cancelled: 'Cancelled',
};

interface Form {
  title: string;
  target_type: StudyTargetType;
  course_id: string;
  topic_id: string;
  book_id: string;
  goal_id: string;
  goal_task_id: string;
  date: string;
  start: string;
  end: string;
  priority_rank: number;
  expected_outcome: string;
  status: StudySessionStatus;
  actual_minutes: string;
}

function initial(
  session: SessionDto | null,
  draft: SessionDraft,
  tz: string,
  options: TargetOptions,
): Form {
  if (session) {
    return {
      title: session.title,
      target_type: session.target_type,
      course_id: session.course_id ?? '',
      topic_id: session.topic_id ?? '',
      book_id: session.book_id ?? '',
      goal_id: session.goal_id ?? '',
      goal_task_id: session.goal_task_id ?? '',
      date: toLocalDate(session.planned_start_at, tz),
      start: toLocalTime(session.planned_start_at, tz),
      end: toLocalTime(session.planned_end_at, tz),
      priority_rank: session.priority_rank,
      expected_outcome: session.expected_outcome ?? '',
      status: session.status,
      actual_minutes: session.actual_minutes?.toString() ?? '',
    };
  }
  const target_type: StudyTargetType = options.courses.length
    ? 'course_topic'
    : options.books.length
      ? 'book'
      : 'goal_task';
  return {
    title: '',
    target_type,
    course_id: options.courses[0]?.id ?? '',
    topic_id: '',
    book_id: options.books[0]?.id ?? '',
    goal_id: options.goals[0]?.id ?? '',
    goal_task_id: '',
    date: draft.date,
    start: draft.start,
    end: draft.end,
    priority_rank: 3,
    expected_outcome: '',
    status: 'planned',
    actual_minutes: '',
  };
}

/** Planned interval from local date + times; an end at or before the start runs past midnight. */
function interval(f: Form, tz: string): { start: number; end: number } | null {
  try {
    const start = localToUtc(f.date, f.start, tz);
    const overnight = parseTimeToMinutes(f.end) <= parseTimeToMinutes(f.start);
    const end = localToUtc(f.date, f.end, tz, overnight ? 1 : 0);
    return end > start ? { start, end } : null;
  } catch {
    return null;
  }
}

export function SessionForm({
  session,
  draft,
  tz,
  options,
  calendar,
  sessions,
  onClose,
  onSaved,
}: {
  session: SessionDto | null;
  draft: SessionDraft;
  tz: string;
  options: TargetOptions;
  calendar: CalendarDto;
  sessions: SessionDto[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState<Form>(() => initial(session, draft, tz, options));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState<ConflictDto[] | null>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const span = interval(f, tz);
  const plannedMinutes = span ? Math.round((span.end - span.start) / MINUTE_MS) : 0;
  const warnings = useMemo(
    () => (span ? previewConflicts(span.start, span.end, calendar, sessions, session?.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [span?.start, span?.end, calendar, sessions, session?.id],
  );

  const course = options.courses.find((c) => c.id === f.course_id);
  const goal = options.goals.find((g) => g.id === f.goal_id);
  const noTargets = options.courses.length + options.books.length + options.goals.length === 0;

  function pickTopic(id: string) {
    const t = course?.topics.find((x) => x.id === id);
    setF((prev) => ({ ...prev, topic_id: id, title: prev.title || t?.title || '' }));
  }
  function pickTask(id: string) {
    const t = goal?.tasks.find((x) => x.id === id);
    setF((prev) => ({ ...prev, goal_task_id: id, title: prev.title || t?.title || '' }));
  }

  function body(extra: Partial<Form> = {}) {
    const x = { ...f, ...extra };
    const sp = interval(x, tz)!;
    const links =
      x.target_type === 'course_topic'
        ? {
            course_id: x.course_id || null,
            topic_id: x.topic_id || null,
            book_id: null,
            goal_id: null,
            goal_task_id: null,
          }
        : x.target_type === 'book'
          ? {
              course_id: null,
              topic_id: null,
              book_id: x.book_id || null,
              goal_id: null,
              goal_task_id: null,
            }
          : {
              course_id: null,
              topic_id: null,
              book_id: null,
              goal_id: x.goal_id || null,
              goal_task_id: x.goal_task_id || null,
            };
    return {
      title: x.title,
      target_type: x.target_type,
      ...links,
      // Only resend times that changed, so status-only edits don't re-run conflict checks.
      ...(session &&
      Date.parse(session.planned_start_at) === sp.start &&
      Date.parse(session.planned_end_at) === sp.end
        ? {}
        : {
            planned_start_at: new Date(sp.start).toISOString(),
            planned_end_at: new Date(sp.end).toISOString(),
          }),
      priority_rank: x.priority_rank,
      expected_outcome: x.expected_outcome || null,
      ...(session ? { status: x.status } : {}),
      ...(x.status === 'completed'
        ? { actual_minutes: x.actual_minutes === '' ? plannedMinutes : Number(x.actual_minutes) }
        : {}),
    };
  }

  async function save(extra: Partial<Form> = {}) {
    if (!interval({ ...f, ...extra }, tz)) {
      setError('Pick a valid date, start and end time.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = session
        ? await api<{ conflicts: ConflictDto[] }>(
            `/api/study-sessions/${session.id}`,
            'PATCH',
            body(extra),
          )
        : await api<{ conflicts: ConflictDto[] }>('/api/study-sessions', 'POST', body(extra));
      if (res.conflicts.length > 0) setSaved(res.conflicts);
      else onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!session || !confirm(`Delete “${session.title}”?`)) return;
    setPending(true);
    try {
      await api(`/api/study-sessions/${session.id}`, 'DELETE');
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  if (saved) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-slate-800">Session saved, but it overlaps protected time:</p>
        <ConflictList conflicts={saved} tz={tz} />
        <div className="flex justify-end">
          <Button onClick={onSaved}>Got it</Button>
        </div>
      </div>
    );
  }

  if (noTargets && !session) {
    return (
      <p className="text-sm text-slate-700">
        Study sessions link to a course, book or goal. Add one first from{' '}
        <a className="text-brand-700 font-medium underline" href="/courses?new=1">
          My Courses
        </a>
        ,{' '}
        <a className="text-brand-700 font-medium underline" href="/books?new=1">
          My Books
        </a>{' '}
        or{' '}
        <a className="text-brand-700 font-medium underline" href="/goals?new=1">
          My Goals
        </a>
        .
      </p>
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <ErrorBanner message={error} />

      <Select
        label="What are you studying?"
        value={f.target_type}
        onChange={(e) => set('target_type', e.target.value as StudyTargetType)}
      >
        <option value="course_topic" disabled={!options.courses.length}>
          Course topic
        </option>
        <option value="book" disabled={!options.books.length}>
          Book
        </option>
        <option value="goal_task" disabled={!options.goals.length}>
          Personal goal
        </option>
      </Select>

      {f.target_type === 'course_topic' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Course"
            required
            value={f.course_id}
            onChange={(e) => setF({ ...f, course_id: e.target.value, topic_id: '' })}
          >
            {options.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            label="Topic (optional)"
            value={f.topic_id}
            onChange={(e) => pickTopic(e.target.value)}
          >
            <option value="">Whole course</option>
            {course?.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {' '.repeat(t.depth)}
                {t.title}
              </option>
            ))}
          </Select>
        </div>
      )}
      {f.target_type === 'book' && (
        <Select
          label="Book"
          required
          value={f.book_id}
          onChange={(e) =>
            setF({
              ...f,
              book_id: e.target.value,
              title: f.title || options.books.find((b) => b.id === e.target.value)?.title || '',
            })
          }
        >
          {options.books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </Select>
      )}
      {f.target_type === 'goal_task' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Goal"
            required
            value={f.goal_id}
            onChange={(e) => setF({ ...f, goal_id: e.target.value, goal_task_id: '' })}
          >
            {options.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </Select>
          <Select
            label="Task (optional)"
            value={f.goal_task_id}
            onChange={(e) => pickTask(e.target.value)}
          >
            <option value="">Whole goal</option>
            {goal?.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {' '.repeat(t.depth)}
                {t.title}
              </option>
            ))}
          </Select>
        </div>
      )}

      <Input
        label="Session title"
        required
        maxLength={300}
        value={f.title}
        onChange={(e) => set('title', e.target.value)}
      />

      <div className="grid grid-cols-3 gap-3">
        <Input
          label="Date"
          type="date"
          required
          value={f.date}
          onChange={(e) => set('date', e.target.value)}
        />
        <Input
          label="Start"
          type="time"
          step={900}
          required
          value={f.start}
          onChange={(e) => set('start', e.target.value)}
        />
        <Input
          label="End"
          type="time"
          step={900}
          required
          value={f.end}
          onChange={(e) => set('end', e.target.value)}
          hint={plannedMinutes ? `${plannedMinutes} min` : undefined}
        />
      </div>

      {warnings.length > 0 && (
        <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="mb-1 text-sm font-medium text-amber-950">This time overlaps:</p>
          <ConflictList conflicts={warnings} tz={tz} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Priority"
          value={f.priority_rank}
          onChange={(e) => set('priority_rank', Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5].map((p) => (
            <option key={p} value={p}>
              {p} {p === 1 ? '(highest)' : p === 5 ? '(lowest)' : ''}
            </option>
          ))}
        </Select>
        {session && (
          <Select
            label="Status"
            value={f.status}
            onChange={(e) => set('status', e.target.value as StudySessionStatus)}
          >
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        )}
      </div>

      {f.status === 'completed' && (
        <Input
          label="Actual minutes studied"
          type="number"
          min={0}
          max={1440}
          placeholder={String(plannedMinutes)}
          value={f.actual_minutes}
          onChange={(e) => set('actual_minutes', e.target.value)}
        />
      )}

      <Textarea
        label="Expected outcome (optional)"
        maxLength={2000}
        value={f.expected_outcome}
        onChange={(e) => set('expected_outcome', e.target.value)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {session && (session.status === 'planned' || session.status === 'in_progress') && (
            <>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => void save({ status: 'completed' })}
              >
                Mark completed
              </Button>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => void save({ status: 'missed' })}
              >
                Mark missed
              </Button>
            </>
          )}
          {session && (
            <Button variant="ghost" disabled={pending} onClick={() => void remove()}>
              Delete
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : session ? 'Save changes' : 'Add session'}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function ConflictList({ conflicts, tz }: { conflicts: ConflictDto[]; tz: string }) {
  return (
    <ul className="space-y-1 text-sm">
      {conflicts.map((c, i) => (
        <li key={i} className="flex items-start gap-2">
          <span
            className={`mt-0.5 shrink-0 rounded px-1.5 text-xs font-semibold ${c.severity === 'blocking' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}
          >
            {c.severity === 'blocking' ? 'Conflict' : 'Warning'}
          </span>
          <span className="text-slate-800">
            {c.kind === 'study_session'
              ? `Another session: ${c.label}`
              : c.kind === 'break_buffer'
                ? 'Protected break after a commitment'
                : c.label}{' '}
            <span className="text-slate-600">
              ({formatTime(c.start_at, tz)}–{formatTime(c.end_at, tz)})
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
