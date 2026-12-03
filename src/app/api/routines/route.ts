import { json, parseJson, withAuth } from '@/server/http';
import { getProfile, updateProfile } from '@/server/services/profile';
import { getRoutineWithBlocks, updateRoutineTimes } from '@/server/services/routines';
import { routineUpdateSchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId }) => {
  const [routine, profile] = await Promise.all([
    getRoutineWithBlocks(db, userId),
    getProfile(db, userId),
  ]);
  return json({
    ...routine,
    break_buffer_minutes: profile.break_buffer_minutes,
    timezone: profile.timezone,
  });
});

export const PUT = withAuth(async ({ db, userId, request }) => {
  const { wake_time, sleep_time, break_buffer_minutes } = await parseJson(
    request,
    routineUpdateSchema,
  );
  await updateRoutineTimes(db, userId, { wake_time, sleep_time });
  const profile =
    break_buffer_minutes === undefined
      ? await getProfile(db, userId)
      : await updateProfile(db, userId, { break_buffer_minutes });
  const routine = await getRoutineWithBlocks(db, userId);
  return json({
    ...routine,
    break_buffer_minutes: profile.break_buffer_minutes,
    timezone: profile.timezone,
  });
});
