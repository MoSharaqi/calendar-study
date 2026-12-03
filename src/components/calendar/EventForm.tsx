'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Select } from '@/components/ui/Field';
import { ErrorBanner } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { WEEKDAYS } from '@/lib/format';
import {
  localToUtc,
  parseTimeToMinutes,
  toLocalDate,
  toLocalTime,
  weekdayOf,
} from '@/lib/timezone';
import type { CalendarEventType, Flexibility } from '@/server/db/types';
import type { CalendarDto, TargetOptions } from './types';

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
const TYPE_LABEL: Record<CalendarEventType, string> = {
  class: 'Class / lecture',
  personal: 'Personal',
  break: 'Break',
  blocked: 'Blocked time',
  deadline: 'Deadline',
};

type Repeat = 'none' | 'daily' | 'weekly';
interface Form {
  title: string;
  event_type: CalendarEventType;
  flexibility: Flexibility;
  date: string;
  start: string;
  end: string;
  repeat: Repeat;
  days: number[];
  until: string;
  course_id: string;
}

export type EventSeries = CalendarDto['events'][number];

function fromRule(rule: string | null): Pick<Form, 'repeat' | 'days' | 'until'> {
  if (!rule) return { repeat: 'none', days: [], until: '' };
  const parts = new Map(rule.split(';').map((p) => p.split('=') as [string, string]));
  const until = parts.get('UNTIL');
  return {
    repeat: parts.get('FREQ') === 'DAILY' ? 'daily' : 'weekly',
    days: (parts.get('BYDAY') ?? '')
      .split(',')
      .filter(Boolean)
      .map((c) => DAY_CODES.indexOf(c as (typeof DAY_CODES)[number]))
      .filter((d) => d >= 0),
    until: until ? `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` : '',
  };
}

function toRule(f: Form): string | null {
  if (f.repeat === 'none') return null;
  const parts = [`FREQ=${f.repeat === 'daily' ? 'DAILY' : 'WEEKLY'}`];
  if (f.repeat === 'weekly' && f.days.length)
    parts.push(
      `BYDAY=${[...f.days]
        .sort()
        .map((d) => DAY_CODES[d])
        .join(',')}`,
    );
  if (f.until) parts.push(`UNTIL=${f.until.replaceAll('-', '')}`);
  return parts.join(';');
}

export function EventForm({
  event,
  draftDate,
  tz,
  options,
  onClose,
  onSaved,
}: {
  event: EventSeries | null;
  draftDate: string;
  tz: string;
  options: TargetOptions;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState<Form>(() =>
    event
      ? {
          title: event.title,
          event_type: event.event_type,
          flexibility: event.flexibility,
          date: toLocalDate(event.series_start_at, tz),
          start: toLocalTime(event.series_start_at, tz),
          end: toLocalTime(event.series_end_at, tz),
          course_id: event.course_id ?? '',
          ...fromRule(event.recurrence_rule),
        }
      : {
          title: '',
          event_type: 'class',
          flexibility: 'fixed',
          date: draftDate,
          start: '09:00',
          end: '10:00',
          repeat: 'none',
          days: [weekdayOf(draftDate)],
          until: '',
          course_id: '',
        },
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((prev) => ({ ...prev, [k]: v }));
  const isDeadline = f.event_type === 'deadline';

  async function save(e: React.FormEvent) {
    e.preventDefault();
    let start: number;
    let end: number;
    try {
      start = localToUtc(f.date, f.start, tz);
      end = isDeadline
        ? start
        : localToUtc(
            f.date,
            f.end,
            tz,
            parseTimeToMinutes(f.end) <= parseTimeToMinutes(f.start) ? 1 : 0,
          );
    } catch {
      setError('Pick a valid date and time.');
      return;
    }
    const body = {
      title: f.title,
      event_type: f.event_type,
      flexibility: isDeadline ? 'fixed' : f.flexibility,
      start_at: new Date(start).toISOString(),
      end_at: new Date(end).toISOString(),
      recurrence_rule: isDeadline ? null : toRule(f),
      course_id: f.course_id || null,
    };
    setPending(true);
    setError(null);
    try {
      if (event) await api(`/api/calendar-events/${event.event_id}`, 'PATCH', body);
      else await api('/api/calendar-events', 'POST', body);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  async function remove() {
    if (
      !event ||
      !confirm(
        event.is_recurring
          ? `Delete every occurrence of “${event.title}”?`
          : `Delete “${event.title}”?`,
      )
    )
      return;
    setPending(true);
    try {
      await api(`/api/calendar-events/${event.event_id}`, 'DELETE');
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <ErrorBanner message={error} />
      {event?.is_recurring && (
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-950">
          Changes apply to the whole repeating series.
        </p>
      )}
      <Input
        label="Title"
        required
        maxLength={300}
        value={f.title}
        onChange={(e) => set('title', e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Type"
          value={f.event_type}
          onChange={(e) => set('event_type', e.target.value as CalendarEventType)}
        >
          {Object.entries(TYPE_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        {!isDeadline && (
          <Select
            label="Flexibility"
            value={f.flexibility}
            onChange={(e) => set('flexibility', e.target.value as Flexibility)}
            hint={f.flexibility === 'fixed' ? 'Never scheduled over.' : 'Can be moved if needed.'}
          >
            <option value="fixed">Fixed</option>
            <option value="flexible">Flexible</option>
          </Select>
        )}
      </div>
      <div className={`grid gap-3 ${isDeadline ? 'grid-cols-2' : 'grid-cols-3'}`}>
        <Input
          label="Date"
          type="date"
          required
          value={f.date}
          onChange={(e) => set('date', e.target.value)}
        />
        <Input
          label={isDeadline ? 'Due at' : 'Start'}
          type="time"
          required
          value={f.start}
          onChange={(e) => set('start', e.target.value)}
        />
        {!isDeadline && (
          <Input
            label="End"
            type="time"
            required
            value={f.end}
            onChange={(e) => set('end', e.target.value)}
          />
        )}
      </div>

      {!isDeadline && (
        <fieldset className="grid gap-3">
          <legend className="mb-1 text-sm font-medium text-slate-800">Repeat</legend>
          <Select
            label="Repeats"
            value={f.repeat}
            onChange={(e) => set('repeat', e.target.value as Repeat)}
          >
            <option value="none">Does not repeat</option>
            <option value="daily">Every day</option>
            <option value="weekly">Weekly</option>
          </Select>
          {f.repeat === 'weekly' && (
            <div className="flex flex-wrap gap-3" role="group" aria-label="Repeat on">
              {WEEKDAYS.map((name, d) => (
                <Checkbox
                  key={name}
                  label={name.slice(0, 3)}
                  checked={f.days.includes(d)}
                  onChange={(e) =>
                    set('days', e.target.checked ? [...f.days, d] : f.days.filter((x) => x !== d))
                  }
                />
              ))}
            </div>
          )}
          {f.repeat !== 'none' && (
            <Input
              label="Until (optional)"
              type="date"
              min={f.date}
              value={f.until}
              onChange={(e) => set('until', e.target.value)}
            />
          )}
        </fieldset>
      )}

      {options.courses.length > 0 && (
        <Select
          label="Course (optional)"
          value={f.course_id}
          onChange={(e) => set('course_id', e.target.value)}
        >
          <option value="">None</option>
          {options.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}

      <div className="flex flex-wrap justify-between gap-2">
        <div>
          {event && (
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
            {pending ? 'Saving…' : event ? 'Save changes' : 'Add event'}
          </Button>
        </div>
      </div>
    </form>
  );
}
