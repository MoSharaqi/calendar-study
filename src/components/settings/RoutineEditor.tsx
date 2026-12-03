'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Badge, Card, ErrorBanner } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { formatDate, formatMinutes, WEEKDAYS } from '@/lib/format';
import type { RoutineBlockRow } from '@/server/db/types';
import type { DailyAvailability } from '@/server/engines/scheduling/availability';
import type { RoutineDto } from '@/server/services/routines';

const CATEGORIES = ['class', 'commute', 'meal', 'exercise', 'break', 'other'] as const;
const CATEGORY_LABEL: Record<(typeof CATEGORIES)[number], string> = {
  class: 'Class / lecture',
  commute: 'Commute',
  meal: 'Meal',
  exercise: 'Exercise',
  break: 'Break',
  other: 'Other',
};

type BlockForm = {
  title: string;
  category: (typeof CATEGORIES)[number];
  flexibility: 'fixed' | 'flexible';
  schedule: 'weekly' | 'once';
  days: number[];
  specific_date: string;
  start_time: string;
  end_time: string;
};

const emptyBlock: BlockForm = {
  title: '',
  category: 'class',
  flexibility: 'fixed',
  schedule: 'weekly',
  days: [1],
  specific_date: '',
  start_time: '09:00',
  end_time: '10:30',
};

export function RoutineEditor({
  routine,
  breakBufferMinutes,
  weekAvailability,
  totalAvailableMinutes,
}: {
  routine: RoutineDto;
  breakBufferMinutes: number;
  weekAvailability: DailyAvailability[];
  totalAvailableMinutes: number;
}) {
  const router = useRouter();
  const [times, setTimes] = useState({
    wake_time: routine.wake_time,
    sleep_time: routine.sleep_time,
    break_buffer_minutes: breakBufferMinutes,
  });
  const [timesError, setTimesError] = useState<string | null>(null);
  const [savingTimes, setSavingTimes] = useState(false);

  const [editing, setEditing] = useState<RoutineBlockRow | 'new' | null>(null);
  const [form, setForm] = useState<BlockForm>(emptyBlock);
  const [blockError, setBlockError] = useState<string | null>(null);
  const [savingBlock, setSavingBlock] = useState(false);

  const weekly = routine.blocks.filter((b) => b.day_of_week != null);
  const once = routine.blocks.filter((b) => b.specific_date != null);
  const wraps = times.sleep_time <= times.wake_time;

  async function saveTimes(e: React.FormEvent) {
    e.preventDefault();
    setSavingTimes(true);
    setTimesError(null);
    try {
      await api('/api/routines', 'PUT', times);
      router.refresh();
    } catch (err) {
      setTimesError(errorMessage(err));
    } finally {
      setSavingTimes(false);
    }
  }

  function openNew() {
    setForm(emptyBlock);
    setBlockError(null);
    setEditing('new');
  }

  function openEdit(b: RoutineBlockRow) {
    setForm({
      title: b.title,
      category: b.category,
      flexibility: b.flexibility,
      schedule: b.day_of_week != null ? 'weekly' : 'once',
      days: b.day_of_week != null ? [b.day_of_week] : [1],
      specific_date: b.specific_date ?? '',
      start_time: b.start_time,
      end_time: b.end_time,
    });
    setBlockError(null);
    setEditing(b);
  }

  async function saveBlock(e: React.FormEvent) {
    e.preventDefault();
    setSavingBlock(true);
    setBlockError(null);
    const base = {
      title: form.title,
      category: form.category,
      flexibility: form.flexibility,
      start_time: form.start_time,
      end_time: form.end_time,
    };
    try {
      if (editing === 'new') {
        if (form.schedule === 'weekly') {
          if (form.days.length === 0) throw new Error('Pick at least one day.');
          // One recurring block per selected weekday.
          for (const d of form.days)
            await api('/api/routines/blocks', 'POST', { ...base, day_of_week: d });
        } else {
          await api('/api/routines/blocks', 'POST', { ...base, specific_date: form.specific_date });
        }
      } else if (editing) {
        await api(`/api/routines/blocks/${editing.id}`, 'PATCH', {
          ...base,
          ...(form.schedule === 'weekly'
            ? { day_of_week: form.days[0] ?? 1, specific_date: null }
            : { specific_date: form.specific_date, day_of_week: null }),
        });
      }
      setEditing(null);
      router.refresh();
    } catch (err) {
      setBlockError(errorMessage(err));
    } finally {
      setSavingBlock(false);
    }
  }

  async function removeBlock(b: RoutineBlockRow) {
    if (!confirm(`Delete “${b.title}”?`)) return;
    try {
      await api(`/api/routines/blocks/${b.id}`, 'DELETE');
      router.refresh();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  const blockRow = (b: RoutineBlockRow) => (
    <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900">{b.title}</p>
        <p className="text-sm text-slate-600">
          {b.day_of_week != null ? WEEKDAYS[b.day_of_week] : formatDate(b.specific_date!)} ·{' '}
          {b.start_time}–{b.end_time}
          {b.end_time <= b.start_time && ' (+1 day)'} · {CATEGORY_LABEL[b.category]}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={b.flexibility === 'fixed' || b.category === 'break' ? 'rose' : 'amber'}>
          {b.category === 'break' ? 'protected' : b.flexibility}
        </Badge>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openEdit(b)}
          aria-label={`Edit ${b.title}`}
        >
          Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => removeBlock(b)}
          aria-label={`Delete ${b.title}`}
        >
          Delete
        </Button>
      </div>
    </li>
  );

  return (
    <>
      <Card title="Daily routine">
        <form onSubmit={saveTimes} className="grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-4">
            <ErrorBanner message={timesError} />
          </div>
          <Input
            label="Wake-up time"
            type="time"
            required
            value={times.wake_time}
            onChange={(e) => setTimes({ ...times, wake_time: e.target.value })}
          />
          <Input
            label="Sleep time"
            type="time"
            required
            value={times.sleep_time}
            onChange={(e) => setTimes({ ...times, sleep_time: e.target.value })}
            hint={wraps ? 'Past midnight: you sleep into the next day.' : undefined}
          />
          <Input
            label="Break after commitments (min)"
            type="number"
            min={0}
            max={120}
            value={times.break_buffer_minutes}
            onChange={(e) => setTimes({ ...times, break_buffer_minutes: Number(e.target.value) })}
          />
          <div className="flex items-end">
            <Button type="submit" disabled={savingTimes} className="w-full sm:w-auto">
              {savingTimes ? 'Saving…' : 'Save routine'}
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Commitments & activities"
        action={
          <Button size="sm" onClick={openNew}>
            Add block
          </Button>
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          <strong className="font-medium text-slate-800">Fixed</strong> commitments (classes, work)
          and breaks are always protected.{' '}
          <strong className="font-medium text-slate-800">Flexible</strong> activities (gym, hobbies)
          also block time but may be moved later with your permission.
        </p>
        <h3 className="mt-4 text-sm font-semibold text-slate-800">Weekly</h3>
        {weekly.length ? (
          <ul className="divide-y divide-slate-100">{weekly.map(blockRow)}</ul>
        ) : (
          <p className="py-2 text-sm text-slate-600">No weekly commitments yet.</p>
        )}
        <h3 className="mt-4 text-sm font-semibold text-slate-800">One-off (temporary)</h3>
        {once.length ? (
          <ul className="divide-y divide-slate-100">{once.map(blockRow)}</ul>
        ) : (
          <p className="py-2 text-sm text-slate-600">No temporary blocks.</p>
        )}
      </Card>

      <Card title="Real availability this week">
        <p className="mb-3 text-sm text-slate-600">
          Study time left after sleep, commitments and breaks:{' '}
          <strong className="text-slate-900">{formatMinutes(totalAvailableMinutes)}</strong>
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-7">
          {weekAvailability.map((d) => (
            <li key={d.date} className="rounded-lg border border-slate-200 p-2 text-center">
              <p className="text-xs font-medium text-slate-600">{formatDate(d.date)}</p>
              <p className="text-base font-semibold text-slate-900">
                {formatMinutes(d.availableMinutes)}
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add routine block' : 'Edit routine block'}
      >
        <form onSubmit={saveBlock} className="grid gap-4">
          <ErrorBanner message={blockError} />
          <Input
            label="Title"
            required
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Calculus lecture"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as BlockForm['category'] })
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </Select>
            <Select
              label="Type"
              value={form.flexibility}
              onChange={(e) =>
                setForm({ ...form, flexibility: e.target.value as BlockForm['flexibility'] })
              }
            >
              <option value="fixed">Fixed (cannot move)</option>
              <option value="flexible">Flexible (can move)</option>
            </Select>
          </div>
          <fieldset>
            <legend className="text-sm font-medium text-slate-800">Repeats</legend>
            <div className="mt-1 flex gap-4 text-sm">
              {(['weekly', 'once'] as const).map((s) => (
                <label key={s} className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="schedule"
                    checked={form.schedule === s}
                    onChange={() => setForm({ ...form, schedule: s })}
                    className="accent-brand-600"
                  />
                  {s === 'weekly' ? 'Every week' : 'One date only'}
                </label>
              ))}
            </div>
          </fieldset>
          {form.schedule === 'weekly' ? (
            <fieldset>
              <legend className="text-sm font-medium text-slate-800">
                {editing === 'new' ? 'Days' : 'Day'}
              </legend>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {WEEKDAYS.map((d, i) => {
                  const on = form.days.includes(i);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setForm({
                          ...form,
                          days:
                            editing === 'new'
                              ? on
                                ? form.days.filter((x) => x !== i)
                                : [...form.days, i]
                              : [i],
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1.5 text-sm ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-800'}`}
                    >
                      {d.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <Input
              label="Date"
              type="date"
              required
              value={form.specific_date}
              onChange={(e) => setForm({ ...form, specific_date: e.target.value })}
            />
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start"
              type="time"
              required
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
            />
            <Input
              label="End"
              type="time"
              required
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              hint={form.end_time <= form.start_time ? 'Ends the next day.' : undefined}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingBlock}>
              {savingBlock ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
