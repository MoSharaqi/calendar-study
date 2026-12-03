'use client';

import { useEffect, useRef, useState } from 'react';
import { formatDate, formatMinutes, formatTime } from '@/lib/format';
import {
  localDayInterval,
  localToUtc,
  minutesSinceLocalMidnight,
  minutesToTime,
  MINUTE_MS,
} from '@/lib/timezone';
import type { CalendarDto, SessionDto } from './types';

const HOUR_PX = 48;
const PX_PER_MIN = HOUR_PX / 60;
const SNAP = 15;
const DAY_MIN = 24 * 60;

interface Segment {
  key: string;
  top: number; // minutes from local midnight
  bottom: number;
}

interface Laid<T> {
  item: T;
  seg: Segment;
  lane: number;
  lanes: number;
}

/** Clip an instant range to a local day and express it in minutes since midnight. */
function segmentFor(startIso: string, endIso: string, date: string, tz: string): Segment | null {
  const day = localDayInterval(date, tz);
  const s = Math.max(Date.parse(startIso), day.start);
  const e = Math.min(Date.parse(endIso), day.end);
  if (e <= s) return null;
  const top = minutesSinceLocalMidnight(s, tz);
  const bottom = e >= day.end ? DAY_MIN : minutesSinceLocalMidnight(e, tz);
  return { key: `${date}-${s}`, top, bottom: Math.max(bottom, top + 10) };
}

/** Side-by-side lanes for overlapping items (greedy interval colouring per cluster). */
function layout<T>(items: { item: T; seg: Segment }[]): Laid<T>[] {
  const sorted = [...items].sort((a, b) => a.seg.top - b.seg.top || b.seg.bottom - a.seg.bottom);
  const out: Laid<T>[] = [];
  let cluster: Laid<T>[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    for (const c of cluster) c.lanes = lanes;
    out.push(...cluster);
    cluster = [];
  };
  for (const it of sorted) {
    if (it.seg.top >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.seg.bottom > it.seg.top).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ ...it, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, it.seg.bottom);
  }
  if (cluster.length) flush();
  return out;
}

const ROUTINE_STYLE: Record<string, string> = {
  sleep: 'sleep-hatch text-slate-700',
  fixed: 'bg-slate-100 border-l-4 border-slate-500 text-slate-800',
  flexible: 'bg-amber-50 border-l-4 border-dashed border-amber-500 text-amber-900',
  break_buffer: 'bg-slate-50 text-slate-600',
};

const EVENT_STYLE: Record<string, string> = {
  class: 'bg-sky-100 border-sky-600 text-sky-950',
  personal: 'bg-violet-100 border-violet-600 text-violet-950',
  break: 'bg-emerald-50 border-emerald-600 text-emerald-950',
  blocked: 'bg-slate-200 border-slate-600 text-slate-900',
  deadline: 'bg-rose-100 border-rose-600 text-rose-950',
};

const SESSION_STYLE: Record<SessionDto['status'], string> = {
  planned: 'bg-brand-600 text-white border-brand-800',
  in_progress: 'bg-brand-700 text-white border-brand-900 ring-2 ring-brand-300',
  completed: 'bg-emerald-700 text-white border-emerald-900',
  missed: 'bg-rose-100 text-rose-900 border-rose-600 line-through',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-400 line-through',
};

interface DragState {
  id: string;
  mode: 'move' | 'resize';
  x: number;
  y: number;
  dateIdx: number;
  startMs: number;
  endMs: number;
  dMin: number;
  dDay: number;
}

export interface TimeGridProps {
  dates: string[];
  today: string;
  tz: string;
  data: CalendarDto;
  sessions: SessionDto[];
  /** Initial scroll position (minutes since midnight), typically wake time. */
  scrollToMinutes?: number;
  onSessionOpen: (id: string) => void;
  onEventOpen: (eventId: string) => void;
  onSessionMove: (id: string, start: number, end: number) => void;
  onSlotPick: (date: string, startMinutes: number, endMinutes: number) => void;
}

export function TimeGrid({
  dates,
  today,
  tz,
  data,
  sessions,
  scrollToMinutes = 7 * 60,
  onSessionOpen,
  onEventOpen,
  onSessionMove,
  onSlotPick,
}: TimeGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (scrollRef.current)
      scrollRef.current.scrollTop = Math.max(0, (scrollToMinutes - 30) * PX_PER_MIN);
    // Only on first mount / when the visible range changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dates[0]]);

  useEffect(() => {
    // The "now" line is client-only (avoids a server/client mismatch).
    const tick = () => setNow(Date.now());
    const first = requestAnimationFrame(tick);
    const t = setInterval(tick, 60_000);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(t);
    };
  }, []);

  const draggable = (s: SessionDto) => s.status === 'planned' || s.status === 'in_progress';

  function beginDrag(
    e: React.PointerEvent,
    s: SessionDto,
    dateIdx: number,
    mode: DragState['mode'],
  ) {
    if (!draggable(s) || e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({
      id: s.id,
      mode,
      x: e.clientX,
      y: e.clientY,
      dateIdx,
      startMs: Date.parse(s.planned_start_at),
      endMs: Date.parse(s.planned_end_at),
      dMin: 0,
      dDay: 0,
    });
  }

  function moveDrag(e: React.PointerEvent) {
    if (!drag) return;
    const dMin = Math.round((e.clientY - drag.y) / PX_PER_MIN / SNAP) * SNAP;
    let dDay = 0;
    if (drag.mode === 'move' && colsRef.current && dates.length > 1) {
      const colW = colsRef.current.getBoundingClientRect().width / dates.length;
      dDay = Math.max(
        -drag.dateIdx,
        Math.min(dates.length - 1 - drag.dateIdx, Math.round((e.clientX - drag.x) / colW)),
      );
    }
    if (dMin !== drag.dMin || dDay !== drag.dDay) setDrag({ ...drag, dMin, dDay });
  }

  /** The dragged session's proposed interval, or null if unchanged. */
  function proposed(d: DragState): { start: number; end: number } | null {
    if (d.dMin === 0 && d.dDay === 0) return null;
    const duration = d.endMs - d.startMs;
    if (d.mode === 'resize') {
      return {
        start: d.startMs,
        end: d.startMs + Math.max(SNAP * MINUTE_MS, duration + d.dMin * MINUTE_MS),
      };
    }
    const date = dates[d.dateIdx + d.dDay]!;
    const startMin = Math.max(
      0,
      Math.min(DAY_MIN - SNAP, snap(minutesSinceLocalMidnight(d.startMs, tz)) + d.dMin),
    );
    const start = localToUtc(date, minutesToTime(startMin), tz);
    return { start, end: start + duration };
  }

  function endDrag(e: React.PointerEvent, s: SessionDto) {
    if (!drag || drag.id !== s.id) return;
    const p = proposed(drag);
    setDrag(null);
    if (p) onSessionMove(s.id, p.start, p.end);
    else if (drag.mode === 'move') onSessionOpen(s.id);
  }

  const hours = Array.from({ length: 24 }, (_, h) => h);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Day headers + all-day deadlines */}
      <div className="flex border-b border-slate-200">
        <div className="w-14 shrink-0" />
        <div
          className="grid flex-1"
          style={{ gridTemplateColumns: `repeat(${dates.length}, minmax(0, 1fr))` }}
        >
          {dates.map((d) => {
            const deadlines = data.deadlines.filter((x) => x.date === d);
            return (
              <div key={d} className="min-w-0 border-l border-slate-200 px-2 py-2 first:border-l-0">
                <p
                  className={`text-sm font-semibold ${d === today ? 'text-brand-700' : 'text-slate-900'}`}
                >
                  {formatDate(d)}
                  {d === today && <span className="sr-only"> (today)</span>}
                </p>
                <ul className="mt-1 space-y-0.5">
                  {deadlines.map((x) => (
                    <li
                      key={`${x.kind}-${x.id}`}
                      className="truncate rounded bg-rose-50 px-1.5 py-0.5 text-xs font-medium text-rose-800"
                      title={x.title}
                    >
                      ⚑ {x.title}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div ref={scrollRef} className="relative max-h-[70dvh] overflow-y-auto">
        <div className="flex" style={{ height: DAY_MIN * PX_PER_MIN }}>
          {/* Hour gutter */}
          <div className="relative w-14 shrink-0" aria-hidden="true">
            {hours.map((h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-600"
                style={{ top: h * HOUR_PX }}
              >
                {h === 0 ? '' : `${String(h).padStart(2, '0')}:00`}
              </span>
            ))}
          </div>

          <div
            ref={colsRef}
            className="relative grid flex-1"
            style={{ gridTemplateColumns: `repeat(${dates.length}, minmax(0, 1fr))` }}
          >
            {dates.map((date, dateIdx) => {
              const routine = data.routine
                .map((r, i) => ({ r, i, seg: segmentFor(r.start_at, r.end_at, date, tz) }))
                .filter((x) => x.seg);
              const free = data.available
                .map((w) => segmentFor(w.start_at, w.end_at, date, tz))
                .filter((s): s is Segment => !!s);
              type Item =
                | { kind: 'event'; ev: CalendarDto['events'][number] }
                | { kind: 'session'; s: SessionDto };
              const items: { item: Item; seg: Segment }[] = [];
              for (const ev of data.events) {
                if (ev.event_type === 'deadline') continue;
                const seg = segmentFor(ev.start_at, ev.end_at, date, tz);
                if (seg) items.push({ item: { kind: 'event', ev }, seg });
              }
              for (const s of sessions) {
                const seg = segmentFor(s.planned_start_at, s.planned_end_at, date, tz);
                if (seg) items.push({ item: { kind: 'session', s }, seg });
              }
              const laid = layout(items);

              const dragged = drag ? sessions.find((s) => s.id === drag.id) : undefined;
              const preview =
                drag && dragged
                  ? (proposed(drag) ?? { start: drag.startMs, end: drag.endMs })
                  : null;
              const previewSeg = preview
                ? segmentFor(
                    new Date(preview.start).toISOString(),
                    new Date(preview.end).toISOString(),
                    date,
                    tz,
                  )
                : null;
              const nowMin =
                now !== null && date === today ? minutesSinceLocalMidnight(now, tz) : null;

              return (
                <div
                  key={date}
                  className="relative border-l border-slate-200 first:border-l-0"
                  aria-label={`Schedule for ${formatDate(date)}`}
                  role="group"
                >
                  {hours.map((h) => (
                    <div
                      key={h}
                      className="absolute inset-x-0 border-t border-slate-100"
                      style={{ top: h * HOUR_PX }}
                      aria-hidden="true"
                    />
                  ))}

                  {/* Free study slots */}
                  {free.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => onSlotPick(date, f.top, Math.min(f.bottom, f.top + 60))}
                      className="group absolute inset-x-0.5 rounded-md border border-dashed border-emerald-300 bg-emerald-50/60 text-left hover:bg-emerald-100/80 focus-visible:z-20"
                      style={{ top: f.top * PX_PER_MIN, height: (f.bottom - f.top) * PX_PER_MIN }}
                      aria-label={`Free ${minutesToTime(f.top)} to ${minutesToTime(f.bottom)} (${formatMinutes(f.bottom - f.top)}). Plan a study session here.`}
                    >
                      <span className="block px-1.5 pt-0.5 text-[11px] font-medium text-emerald-800 opacity-80 group-hover:opacity-100">
                        Free · {formatMinutes(f.bottom - f.top)}
                      </span>
                    </button>
                  ))}

                  {/* Routine: sleep, fixed/flexible blocks, break buffers */}
                  {routine.map(({ r, i, seg }) => (
                    <div
                      key={`r-${i}-${seg!.key}`}
                      className={`pointer-events-none absolute inset-x-0 overflow-hidden px-1.5 text-[11px] ${ROUTINE_STYLE[r.kind] ?? ''}`}
                      style={{
                        top: seg!.top * PX_PER_MIN,
                        height: (seg!.bottom - seg!.top) * PX_PER_MIN,
                      }}
                    >
                      {seg!.bottom - seg!.top >= 20 && (
                        <span className="font-medium">
                          {r.kind === 'sleep'
                            ? 'Sleep'
                            : r.kind === 'break_buffer'
                              ? 'Break'
                              : r.label}
                          {r.kind === 'flexible' && ' (flexible)'}
                        </span>
                      )}
                    </div>
                  ))}

                  {/* Events and sessions */}
                  {laid.map(({ item, seg, lane, lanes }) => {
                    const style = {
                      top: seg.top * PX_PER_MIN,
                      height: Math.max(18, (seg.bottom - seg.top) * PX_PER_MIN),
                      left: `calc(${(lane / lanes) * 100}% + 2px)`,
                      width: `calc(${100 / lanes}% - 4px)`,
                    };
                    if (item.kind === 'event') {
                      const ev = item.ev;
                      return (
                        <button
                          key={`e-${ev.event_id}-${seg.key}`}
                          type="button"
                          onClick={() => onEventOpen(ev.event_id)}
                          className={`absolute z-10 overflow-hidden rounded-md border-l-4 px-1.5 py-0.5 text-left text-xs ${EVENT_STYLE[ev.event_type] ?? ''}`}
                          style={style}
                        >
                          <span className="block truncate font-semibold">{ev.title}</span>
                          <span className="block truncate">
                            {formatTime(ev.start_at, tz)}–{formatTime(ev.end_at, tz)}
                            {ev.flexibility === 'flexible' && ' · flexible'}
                          </span>
                        </button>
                      );
                    }
                    const s = item.s;
                    return (
                      <div
                        key={`s-${s.id}-${seg.key}`}
                        className={`absolute z-10 overflow-hidden rounded-md border-l-4 text-xs shadow-sm ${SESSION_STYLE[s.status]} ${draggable(s) ? 'cursor-grab touch-none' : ''} ${drag?.id === s.id ? 'opacity-40' : ''}`}
                        style={style}
                        onPointerDown={(e) => beginDrag(e, s, dateIdx, 'move')}
                        onPointerMove={moveDrag}
                        onPointerUp={(e) => endDrag(e, s)}
                        onPointerCancel={() => setDrag(null)}
                      >
                        <button
                          type="button"
                          className="block size-full px-1.5 py-0.5 text-left"
                          onClick={(e) => {
                            // Pointer users open via endDrag; keyboard users via Enter/Space.
                            if (e.detail === 0 || !draggable(s)) onSessionOpen(s.id);
                          }}
                          aria-label={`${s.title}, ${formatTime(s.planned_start_at, tz)} to ${formatTime(s.planned_end_at, tz)}, ${s.status.replace('_', ' ')}. Open to edit.`}
                        >
                          <span className="block truncate font-semibold">{s.title}</span>
                          <span className="block truncate opacity-90">
                            {formatTime(s.planned_start_at, tz)}–{formatTime(s.planned_end_at, tz)}{' '}
                            · P{s.priority_rank}
                          </span>
                        </button>
                        {draggable(s) && (
                          <div
                            className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
                            aria-hidden="true"
                            onPointerDown={(e) => beginDrag(e, s, dateIdx, 'resize')}
                          />
                        )}
                      </div>
                    );
                  })}

                  {/* Drag preview */}
                  {previewSeg && dragged && (
                    <div
                      className="border-brand-700 bg-brand-100/90 text-brand-900 pointer-events-none absolute inset-x-1 z-30 rounded-md border-2 border-dashed px-1.5 py-0.5 text-xs"
                      style={{
                        top: previewSeg.top * PX_PER_MIN,
                        height: (previewSeg.bottom - previewSeg.top) * PX_PER_MIN,
                      }}
                    >
                      <span className="font-semibold">{dragged.title}</span>{' '}
                      {minutesToTime(previewSeg.top)}–{minutesToTime(previewSeg.bottom)}
                    </div>
                  )}

                  {nowMin !== null && (
                    <div
                      className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-rose-600"
                      style={{ top: nowMin * PX_PER_MIN }}
                      aria-hidden="true"
                    >
                      <span className="absolute -top-1.5 -left-1 size-3 rounded-full bg-rose-600" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function snap(min: number) {
  return Math.round(min / SNAP) * SNAP;
}
