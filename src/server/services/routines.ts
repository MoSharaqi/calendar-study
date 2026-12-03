import 'server-only';

import { normalizeTime } from '@/lib/timezone';
import type { Db } from '../db/client';
import type { RoutineBlockRow, RoutineRow } from '../db/types';
import { maybe, one, rows } from './_db';

export interface RoutineDto {
  id: string;
  wake_time: string;
  sleep_time: string;
  blocks: RoutineBlockRow[];
}

const normalizeBlock = (b: RoutineBlockRow): RoutineBlockRow => ({
  ...b,
  start_time: normalizeTime(b.start_time),
  end_time: normalizeTime(b.end_time),
});

/** The user's active routine, created with defaults if the signup trigger hasn't run. */
export async function getActiveRoutine(db: Db, userId: string): Promise<RoutineRow> {
  const existing = maybe<RoutineRow>(
    await db.from('routines').select('*').eq('user_id', userId).eq('is_active', true).maybeSingle(),
  );
  if (existing) return existing;
  return one<RoutineRow>(
    await db
      .from('routines')
      .insert({ user_id: userId, wake_time: '07:00', sleep_time: '23:00' })
      .select('*')
      .single(),
  );
}

export async function listBlocks(
  db: Db,
  userId: string,
  routineId: string,
): Promise<RoutineBlockRow[]> {
  const res = await db
    .from('routine_blocks')
    .select('*')
    .eq('user_id', userId)
    .eq('routine_id', routineId)
    .order('day_of_week', { ascending: true, nullsFirst: false })
    .order('specific_date', { ascending: true })
    .order('start_time', { ascending: true });
  return rows<RoutineBlockRow>(res).map(normalizeBlock);
}

export async function getRoutineWithBlocks(db: Db, userId: string): Promise<RoutineDto> {
  const routine = await getActiveRoutine(db, userId);
  return {
    id: routine.id,
    wake_time: normalizeTime(routine.wake_time),
    sleep_time: normalizeTime(routine.sleep_time),
    blocks: await listBlocks(db, userId, routine.id),
  };
}

export async function updateRoutineTimes(
  db: Db,
  userId: string,
  times: { wake_time: string; sleep_time: string },
): Promise<void> {
  const routine = await getActiveRoutine(db, userId);
  one(
    await db
      .from('routines')
      .update(times)
      .eq('id', routine.id)
      .eq('user_id', userId)
      .select('id')
      .single(),
  );
}

export interface BlockInput {
  title: string;
  category: RoutineBlockRow['category'];
  flexibility: RoutineBlockRow['flexibility'];
  day_of_week?: number | null;
  specific_date?: string | null;
  start_time: string;
  end_time: string;
}

export async function createBlock(
  db: Db,
  userId: string,
  input: BlockInput,
): Promise<RoutineBlockRow> {
  const routine = await getActiveRoutine(db, userId);
  const row = one<RoutineBlockRow>(
    await db
      .from('routine_blocks')
      .insert({
        ...input,
        day_of_week: input.day_of_week ?? null,
        specific_date: input.specific_date ?? null,
        user_id: userId,
        routine_id: routine.id,
      })
      .select('*')
      .single(),
  );
  return normalizeBlock(row);
}

export async function updateBlock(
  db: Db,
  userId: string,
  id: string,
  patch: Partial<BlockInput>,
): Promise<RoutineBlockRow> {
  // Switching between weekly and one-off: clear the other field so the DB check holds.
  const next: Record<string, unknown> = { ...patch };
  if (patch.day_of_week != null && patch.specific_date === undefined) next.specific_date = null;
  if (patch.specific_date != null && patch.day_of_week === undefined) next.day_of_week = null;

  const row = one<RoutineBlockRow>(
    await db
      .from('routine_blocks')
      .update(next)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single(),
    'Routine block',
  );
  return normalizeBlock(row);
}

export async function deleteBlock(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db
      .from('routine_blocks')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .single(),
    'Routine block',
  );
}
