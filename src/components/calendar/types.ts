import type { StudySessionRow } from '@/server/db/types';
import type { CalendarDto, ConflictDto } from '@/server/services/calendar';

export type { CalendarDto, ConflictDto };
export type SessionDto = StudySessionRow;

/** Lightweight lists for the session form's target pickers. */
export interface TargetOptions {
  courses: { id: string; name: string; topics: { id: string; title: string; depth: number }[] }[];
  books: { id: string; title: string }[];
  goals: { id: string; title: string; tasks: { id: string; title: string; depth: number }[] }[];
}

export type CalendarView = 'day' | 'week';

/** A draft for a new session, e.g. from clicking a free slot. */
export interface SessionDraft {
  date: string;
  start: string; // HH:MM
  end: string; // HH:MM
}
