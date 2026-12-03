import type { CalendarDto, ConflictDto, SessionDto } from './types';

/**
 * Client-side preview of what a proposed session would collide with, using the
 * already-loaded calendar range. The server re-checks on save (authoritative).
 */
export function previewConflicts(
  start: number,
  end: number,
  data: CalendarDto,
  sessions: SessionDto[],
  excludeId?: string,
): ConflictDto[] {
  const out: ConflictDto[] = [];
  const hit = (s: string, e: string) => Date.parse(s) < end && Date.parse(e) > start;
  const clip = (s: string, e: string) => ({
    start_at: new Date(Math.max(start, Date.parse(s))).toISOString(),
    end_at: new Date(Math.min(end, Date.parse(e))).toISOString(),
  });

  for (const r of data.routine) {
    if (!hit(r.start_at, r.end_at)) continue;
    const blocking = r.kind === 'sleep' || r.kind === 'fixed';
    out.push({
      kind: r.kind,
      severity: blocking ? 'blocking' : 'warning',
      label: r.kind === 'sleep' ? 'Sleep' : r.label,
      ...clip(r.start_at, r.end_at),
    });
  }
  for (const e of data.events) {
    if (e.event_type === 'deadline' || !hit(e.start_at, e.end_at)) continue;
    const blocking = e.flexibility === 'fixed' || e.event_type === 'break';
    out.push({
      kind: blocking ? 'fixed' : 'flexible',
      severity: blocking ? 'blocking' : 'warning',
      label: e.title,
      ...clip(e.start_at, e.end_at),
    });
  }
  for (const s of sessions) {
    if (
      s.id === excludeId ||
      s.status === 'cancelled' ||
      !hit(s.planned_start_at, s.planned_end_at)
    )
      continue;
    out.push({
      kind: 'study_session',
      severity: 'warning',
      label: s.title,
      ...clip(s.planned_start_at, s.planned_end_at),
    });
  }
  return out.sort((a, b) =>
    a.severity === b.severity
      ? a.start_at.localeCompare(b.start_at)
      : a.severity === 'blocking'
        ? -1
        : 1,
  );
}
