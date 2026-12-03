import { json, parseJson, withAuth } from '@/server/http';
import { deleteEvent, updateEvent } from '@/server/services/calendar';
import { calendarEventUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, calendarEventUpdateSchema);
  return json(await updateEvent(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteEvent(db, userId, params.id);
  return new Response(null, { status: 204 });
});
